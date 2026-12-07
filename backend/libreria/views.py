"""
Controladores RESTful (ViewSets y APIViews) de Boreal Libros.

Implementa CRUD completo con optimización de consultas ORM (select_related /
prefetch_related / annotate), filtros reales en SQL, endpoint de salud /health/
con SELECT 1, métricas /dashboard/ y protección JWT en endpoints de escritura.
"""

from django.db import connection
from django.db.models import Count, Q, Sum
from rest_framework import permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Autor, Genero, Libro, Pedido
from .serializers import (
    AutorSerializer,
    CustomTokenObtainPairSerializer,
    GeneroSerializer,
    LibroSerializer,
    PedidoSerializer,
    UserProfileSerializer,
)


class JsonDeleteMixin:
    """
    Mixin para que toda petición DELETE responda con código 200 OK y JSON estructurado
    en lugar de 204 No Content vacío.
    """

    def destroy(self, request, *args, **kwargs):
        """Elimina la instancia solicitada y retorna confirmación JSON."""
        instance = self.get_object()
        deleted_id = instance.pk
        deleted_repr = str(instance)
        self.perform_destroy(instance)
        return Response(
            {
                'status_code': status.HTTP_200_OK,
                'message': f'Registro "{deleted_repr}" eliminado exitosamente.',
                'deleted_id': deleted_id,
            },
            status=status.HTTP_200_OK,
        )


class AutorViewSet(JsonDeleteMixin, viewsets.ModelViewSet):
    """ViewSet CRUD para Autores con conteo optimizado de libros asociados."""

    serializer_class = AutorSerializer

    def get_queryset(self):
        """Aplica annotate() para evitar consultas N+1 al contar libros por autor."""
        queryset = Autor.objects.annotate(
            libros_count=Count('libros', distinct=True)
        ).order_by('nombre')

        buscar = self.request.query_params.get('buscar', '').strip()
        if buscar:
            queryset = queryset.filter(
                Q(nombre__icontains=buscar) | Q(nacionalidad__icontains=buscar)
            )
        return queryset


class GeneroViewSet(JsonDeleteMixin, viewsets.ModelViewSet):
    """ViewSet CRUD para Géneros literarios (relación N:M)."""

    serializer_class = GeneroSerializer

    def get_queryset(self):
        """Retorna géneros ordenados con su cantidad de libros."""
        queryset = Genero.objects.annotate(
            libros_count=Count('libros', distinct=True)
        ).order_by('nombre')

        buscar = self.request.query_params.get('buscar', '').strip()
        if buscar:
            queryset = queryset.filter(
                Q(nombre__icontains=buscar) | Q(slug__icontains=buscar)
            )
        return queryset


class LibroViewSet(JsonDeleteMixin, viewsets.ModelViewSet):
    """
    ViewSet CRUD para Libros.
    Optimiza las relaciones 1:N (autor) y N:M (generos) y filtra directamente en SQL.
    """

    serializer_class = LibroSerializer

    def get_queryset(self):
        """Carga autor y géneros en lote y aplica filtros enviados por query params."""
        queryset = (
            Libro.objects.select_related('autor')
            .prefetch_related('generos')
            .order_by('-destacado', '-creado_en', 'titulo')
        )

        params = self.request.query_params
        buscar = params.get('buscar', '').strip()
        autor = params.get('autor', '').strip()
        genero = params.get('genero', '').strip()
        formato = params.get('formato', '').strip()
        destacado = params.get('destacado', '').strip().lower()

        if buscar:
            queryset = queryset.filter(
                Q(titulo__icontains=buscar)
                | Q(isbn__icontains=buscar)
                | Q(sinopsis__icontains=buscar)
                | Q(autor__nombre__icontains=buscar)
            )
        if autor:
            queryset = queryset.filter(autor_id=autor)
        if genero:
            queryset = queryset.filter(generos__id=genero).distinct()
        if formato:
            queryset = queryset.filter(formato=formato)
        if destacado in ('true', '1'):
            queryset = queryset.filter(destacado=True)

        return queryset


class PedidoViewSet(JsonDeleteMixin, viewsets.ModelViewSet):
    """ViewSet CRUD para Pedidos (relación N:M con Libro)."""

    serializer_class = PedidoSerializer

    def get_queryset(self):
        """Precarga los libros y autores de cada pedido con prefetch_related."""
        queryset = Pedido.objects.prefetch_related('libros__autor').order_by('-creado_en')

        params = self.request.query_params
        buscar = params.get('buscar', '').strip()
        estado = params.get('estado', '').strip()

        if buscar:
            queryset = queryset.filter(
                Q(folio__icontains=buscar)
                | Q(cliente_nombre__icontains=buscar)
                | Q(cliente_email__icontains=buscar)
            )
        if estado:
            queryset = queryset.filter(estado=estado)

        return queryset


class HealthCheckAPIView(APIView):
    """
    Endpoint público de salud para Render.com y la barra superior de React.
    Ejecuta SELECT 1 real sobre la base de datos e informa el motor activo.
    """

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        """Verifica conexión con PostgreSQL/MySQL/SQLite y retorna conteos globales."""
        try:
            with connection.cursor() as cursor:
                cursor.execute('SELECT 1;')
                cursor.fetchone()

            engine_path = connection.settings_dict.get('ENGINE', '')
            if 'postgresql' in engine_path or 'postgis' in engine_path:
                db_motor = 'PostgreSQL (Producción)'
            elif 'mysql' in engine_path:
                db_motor = 'MySQL (Producción)'
            else:
                db_motor = 'SQLite (Solo Desarrollo Local)'

            return Response(
                {
                    'status_code': status.HTTP_200_OK,
                    'status': 'healthy',
                    'servicio': 'Boreal Libros API REST',
                    'database': db_motor,
                    'conteos': {
                        'autores': Autor.objects.count(),
                        'generos': Genero.objects.count(),
                        'libros': Libro.objects.count(),
                        'pedidos': Pedido.objects.count(),
                    },
                },
                status=status.HTTP_200_OK,
            )
        except Exception as exc:
            return Response(
                {
                    'status_code': status.HTTP_500_INTERNAL_SERVER_ERROR,
                    'status': 'unhealthy',
                    'error': 'Falla de conexión con la base de datos',
                    'detail': str(exc),
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class DashboardSummaryAPIView(APIView):
    """Endpoint de métricas consolidadas para el Panel de Gestión de la Librería."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        """Calcula stock total, libros agotados, distribución por formato e ingresos estimados."""
        libros_agg = Libro.objects.aggregate(
            total_libros=Count('id'),
            stock_total=Sum('stock'),
        )
        sin_stock = Libro.objects.filter(stock=0).count()

        pedidos_activos = Pedido.objects.exclude(estado='CANCELADO').prefetch_related('libros')
        ingresos_estimados_clp = sum(int(p.total_clp) for p in pedidos_activos)

        por_formato = list(
            Libro.objects.values('formato')
            .annotate(cantidad=Count('id'))
            .order_by('-cantidad')
        )

        ultimos_pedidos = PedidoSerializer(
            Pedido.objects.prefetch_related('libros__autor').order_by('-creado_en')[:5],
            many=True,
        ).data

        return Response(
            {
                'status_code': status.HTTP_200_OK,
                'kpis': {
                    'total_autores': Autor.objects.count(),
                    'total_generos': Genero.objects.count(),
                    'total_libros': libros_agg['total_libros'] or 0,
                    'stock_total': libros_agg['stock_total'] or 0,
                    'libros_agotados': sin_stock,
                    'total_pedidos': Pedido.objects.count(),
                    'ingresos_estimados_clp': ingresos_estimados_clp,
                },
                'distribucion_formato': por_formato,
                'ultimos_pedidos': ultimos_pedidos,
            },
            status=status.HTTP_200_OK,
        )


class CustomTokenObtainPairView(TokenObtainPairView):
    """Endpoint de login JWT (POST /api/v1/auth/login/) con datos de perfil."""

    serializer_class = CustomTokenObtainPairSerializer


class CurrentUserAPIView(APIView):
    """Endpoint privado protegido con JWT para comprobar cabecera Authorization: Bearer."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        """Retorna el usuario autenticado dueño del token enviado."""
        return Response(
            {
                'status_code': status.HTTP_200_OK,
                'authenticated': True,
                'user': UserProfileSerializer(request.user).data,
            },
            status=status.HTTP_200_OK,
        )
