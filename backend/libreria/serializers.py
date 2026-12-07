"""
Serializers de Django REST Framework para Boreal Libros.

Validan reglas de negocio (precios positivos, stock disponible al crear pedido,
ISBN normalizado) y entregan JSON enriquecido evitando consultas extras en el cliente.
"""

from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import Autor, Genero, Libro, Pedido

User = get_user_model()


class AutorSerializer(serializers.ModelSerializer):
    """Serializer de Autor con conteo calculado de libros publicados."""

    total_libros = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Autor
        fields = [
            'id',
            'nombre',
            'nacionalidad',
            'biografia',
            'anio_nacimiento',
            'sitio_web',
            'total_libros',
            'creado_en',
            'actualizado_en',
        ]
        read_only_fields = ['id', 'creado_en', 'actualizado_en']

    def get_total_libros(self, obj: Autor) -> int:
        """Retorna la cantidad de libros asociados al autor."""
        if hasattr(obj, 'libros_count'):
            return obj.libros_count
        return obj.libros.count()

    def validate_nombre(self, value: str) -> str:
        """Evita nombres vacíos o demasiado cortos."""
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('El nombre del autor debe tener al menos 2 caracteres.')
        return cleaned


class GeneroSerializer(serializers.ModelSerializer):
    """Serializer de Genero literario (relación N:M) con conteo de libros."""

    total_libros = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Genero
        fields = [
            'id',
            'nombre',
            'slug',
            'color_hex',
            'descripcion',
            'total_libros',
            'creado_en',
        ]
        read_only_fields = ['id', 'creado_en']

    def get_total_libros(self, obj: Genero) -> int:
        """Retorna cuántos libros pertenecen a este género."""
        if hasattr(obj, 'libros_count'):
            return obj.libros_count
        return obj.libros.count()

    def validate_slug(self, value: str) -> str:
        """Normaliza el slug a minúsculas sin espacios."""
        return value.strip().lower().replace(' ', '-')


class AutorResumenSerializer(serializers.ModelSerializer):
    """Resumen de Autor anidado dentro de Libro para lectura enriquecida."""

    class Meta:
        model = Autor
        fields = ['id', 'nombre', 'nacionalidad', 'biografia']


class GeneroResumenSerializer(serializers.ModelSerializer):
    """Resumen de Genero anidado dentro de Libro para mostrar insignias con color."""

    class Meta:
        model = Genero
        fields = ['id', 'nombre', 'slug', 'color_hex']


class LibroSerializer(serializers.ModelSerializer):
    """
    Serializer principal de Libro.
    Recibe IDs simples para escribir (autor, generos) y expone objetos legibles
    (autor_detalle, generos_detalle) para pintar tarjetas y fichas en React.
    """

    autor_detalle = AutorResumenSerializer(source='autor', read_only=True)
    generos_detalle = GeneroResumenSerializer(source='generos', many=True, read_only=True)

    class Meta:
        model = Libro
        fields = [
            'id',
            'isbn',
            'titulo',
            'sinopsis',
            'precio_clp',
            'stock',
            'anio_publicacion',
            'editorial',
            'paginas',
            'formato',
            'portada_url',
            'destacado',
            'autor',
            'autor_detalle',
            'generos',
            'generos_detalle',
            'creado_en',
            'actualizado_en',
        ]
        read_only_fields = ['id', 'creado_en', 'actualizado_en']

    def validate_isbn(self, value: str) -> str:
        """Normaliza espacios del código ISBN y valida longitud mínima."""
        cleaned = value.strip().upper()
        if len(cleaned) < 5:
            raise serializers.ValidationError('El ISBN debe contener al menos 5 caracteres.')
        return cleaned

    def validate_precio_clp(self, value: Decimal) -> Decimal:
        """Exige que el precio comercial del libro sea mayor a cero."""
        if value <= 0:
            raise serializers.ValidationError('El precio del libro debe ser mayor a $0 CLP.')
        return value


class LibroResumenPedidoSerializer(serializers.ModelSerializer):
    """Resumen compacto de Libro para mostrar dentro de cada Pedido."""

    autor_nombre = serializers.CharField(source='autor.nombre', read_only=True)

    class Meta:
        model = Libro
        fields = ['id', 'isbn', 'titulo', 'precio_clp', 'formato', 'autor_nombre']


class PedidoSerializer(serializers.ModelSerializer):
    """
    Serializer para Pedidos N:M.
    Valida que el pedido tenga al menos 1 libro y rechaza libros agotados (stock=0)
    al momento de crear una nueva orden de compra.
    """

    libros = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Libro.objects.all(),
    )
    libros_detalle = LibroResumenPedidoSerializer(source='libros', many=True, read_only=True)
    total_clp = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Pedido
        fields = [
            'id',
            'folio',
            'cliente_nombre',
            'cliente_email',
            'direccion_envio',
            'estado',
            'notas',
            'libros',
            'libros_detalle',
            'total_clp',
            'creado_en',
            'actualizado_en',
        ]
        read_only_fields = ['id', 'creado_en', 'actualizado_en']

    def get_total_clp(self, obj: Pedido) -> int:
        """Retorna el total del pedido en pesos chilenos calculado desde BD."""
        return int(obj.total_clp)

    def validate_libros(self, value: list[Libro]) -> list[Libro]:
        """Exige seleccionar al menos un libro en el pedido."""
        if not value:
            raise serializers.ValidationError('Debes incluir al menos un libro en el pedido.')
        return value

    def validate(self, attrs: dict) -> dict:
        """En creación de pedidos nuevos, impide comprar ejemplares con stock en 0."""
        libros = attrs.get('libros')
        if self.instance is None and libros:
            agotados = [libro.titulo for libro in libros if libro.stock <= 0]
            if agotados:
                raise serializers.ValidationError(
                    {
                        'libros': (
                            f'No hay stock disponible para: {", ".join(agotados)}. '
                            'Actualiza el stock o quítalo del carrito.'
                        )
                    }
                )
        return attrs


class UserProfileSerializer(serializers.ModelSerializer):
    """Serializer seguro para exponer perfil del usuario autenticado con JWT."""

    rol = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'is_staff', 'rol']

    def get_rol(self, obj: User) -> str:
        """Traduce los permisos de Django a un rol legible en el Frontend."""
        return 'Administrador Librería' if obj.is_superuser or obj.is_staff else 'Operador Ventas'


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Incluye datos del usuario en la respuesta del endpoint /auth/login/."""

    @classmethod
    def get_token(cls, user):
        """Agrega claims informativos al payload firmado del token JWT."""
        token = super().get_token(user)
        token['username'] = user.username
        token['is_staff'] = user.is_staff
        return token

    def validate(self, attrs):
        """Retorna access, refresh y objeto user."""
        data = super().validate(attrs)
        data['user'] = UserProfileSerializer(self.user).data
        return data
