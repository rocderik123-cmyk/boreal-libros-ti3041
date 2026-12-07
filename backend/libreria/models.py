"""
Modelos relacionales ORM de Boreal Libros (INACAP TI3041).

Define 4 entidades conectadas mediante relaciones 1:N (ForeignKey) y
N:M (ManyToManyField) con integridad referencial explícita y validadores.
"""

import uuid
from decimal import Decimal

from django.core.validators import MinValueValidator, RegexValidator
from django.db import models
from django.utils import timezone


class Autor(models.Model):
    """
    Representa al escritor o escritora de uno o más libros del catálogo.
    Mantiene relación 1:N con Libro usando on_delete=PROTECT para impedir
    borrar accidentalmente un autor que todavía posee libros publicados.
    """

    nombre = models.CharField(
        max_length=120,
        unique=True,
        help_text='Nombre completo del autor o autora.',
    )
    nacionalidad = models.CharField(
        max_length=80,
        help_text='País de origen del autor (ej. Chile, Colombia).',
    )
    biografia = models.TextField(
        blank=True,
        default='',
        help_text='Reseña biográfica mostrada en la ficha del libro.',
    )
    anio_nacimiento = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text='Año de nacimiento opcional.',
    )
    sitio_web = models.URLField(
        blank=True,
        default='',
        help_text='Sitio web oficial o referencia literaria.',
    )
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['nombre']
        verbose_name = 'Autor'
        verbose_name_plural = 'Autores'

    def __str__(self) -> str:
        """Retorna el nombre y nacionalidad del autor."""
        return f'{self.nombre} ({self.nacionalidad})'


class Genero(models.Model):
    """
    Catálogo de géneros literarios para clasificar libros (relación N:M).
    Cada género posee un color hexadecimal para mostrarse como etiqueta visual.
    """

    nombre = models.CharField(
        max_length=60,
        unique=True,
        help_text='Nombre visible del género literario (ej. Ciencia Ficción).',
    )
    slug = models.SlugField(
        max_length=60,
        unique=True,
        help_text='Identificador amigable sin espacios para filtros en URL.',
    )
    color_hex = models.CharField(
        max_length=7,
        default='#9F1239',
        validators=[
            RegexValidator(
                regex=r'^#[0-9A-Fa-f]{6}$',
                message='El color debe estar en formato hexadecimal válido (#RRGGBB).',
            )
        ],
        help_text='Color hexadecimal de la etiqueta en la vitrina React.',
    )
    descripcion = models.CharField(
        max_length=200,
        blank=True,
        default='',
        help_text='Descripción corta del género.',
    )
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['nombre']
        verbose_name = 'Género'
        verbose_name_plural = 'Géneros'

    def __str__(self) -> str:
        """Retorna el nombre legible del género."""
        return self.nombre


class Libro(models.Model):
    """
    Entidad central del catálogo de Boreal Libros.
    Se vincula 1:N con Autor (PROTECT) y N:M con Genero (ManyToManyField).
    """

    class Formato(models.TextChoices):
        TAPA_BLANDA = 'TAPA_BLANDA', 'Tapa Blanda'
        TAPA_DURA = 'TAPA_DURA', 'Tapa Dura'
        EBOOK = 'EBOOK', 'eBook Digital'
        AUDIOLIBRO = 'AUDIOLIBRO', 'Audiolibro'

    isbn = models.CharField(
        max_length=20,
        unique=True,
        help_text='Código ISBN único de edición (ej. 978-8401337208).',
    )
    titulo = models.CharField(
        max_length=160,
        help_text='Título completo del libro.',
    )
    sinopsis = models.TextField(
        help_text='Resumen comercial o contraportada del libro.',
    )
    precio_clp = models.DecimalField(
        max_digits=10,
        decimal_places=0,
        validators=[MinValueValidator(1)],
        help_text='Precio de venta en pesos chilenos (CLP), mayor a cero.',
    )
    stock = models.PositiveIntegerField(
        default=1,
        help_text='Unidades disponibles para venta inmediata.',
    )
    anio_publicacion = models.PositiveIntegerField(
        help_text='Año de publicación de la obra o edición.',
    )
    editorial = models.CharField(
        max_length=100,
        help_text='Sello editorial responsable.',
    )
    paginas = models.PositiveIntegerField(
        default=100,
        validators=[MinValueValidator(1)],
        help_text='Cantidad total de páginas o duración equivalente.',
    )
    formato = models.CharField(
        max_length=20,
        choices=Formato.choices,
        default=Formato.TAPA_BLANDA,
        help_text='Formato físico o digital del ejemplar.',
    )
    portada_url = models.URLField(
        max_length=500,
        blank=True,
        default='',
        help_text='URL pública de la imagen de portada (opcional; si falla se genera portada editorial).',
    )
    destacado = models.BooleanField(
        default=False,
        help_text='Marca el libro para destacarlo en el encabezado de la vitrina.',
    )
    # Relación 1:N: PROTECT protege la integridad impidiendo borrar autores con libros
    autor = models.ForeignKey(
        Autor,
        on_delete=models.PROTECT,
        related_name='libros',
        help_text='Autor principal del libro.',
    )
    # Relación N:M: un libro puede pertenecer a varios géneros literarios
    generos = models.ManyToManyField(
        Genero,
        related_name='libros',
        blank=True,
        help_text='Géneros literarios asociados al libro.',
    )
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-destacado', '-creado_en', 'titulo']
        verbose_name = 'Libro'
        verbose_name_plural = 'Libros'

    def __str__(self) -> str:
        """Retorna título y autor del libro."""
        return f'{self.titulo} — {self.autor.nombre}'


class Pedido(models.Model):
    """
    Orden de compra registrada desde el carrito de la tienda o el panel administrativo.
    Se vincula N:M con Libro mediante ManyToManyField.
    """

    class EstadoPedido(models.TextChoices):
        PENDIENTE = 'PENDIENTE', 'Pendiente'
        PAGADO = 'PAGADO', 'Pagado'
        ENVIADO = 'ENVIADO', 'Enviado'
        ENTREGADO = 'ENTREGADO', 'Entregado'
        CANCELADO = 'CANCELADO', 'Cancelado'

    folio = models.CharField(
        max_length=30,
        unique=True,
        blank=True,
        help_text='Código único del pedido (se autogenera si no se indica).',
    )
    cliente_nombre = models.CharField(
        max_length=120,
        help_text='Nombre completo de quien realiza la compra.',
    )
    cliente_email = models.EmailField(
        help_text='Correo de contacto para comprobante y despacho.',
    )
    direccion_envio = models.CharField(
        max_length=200,
        help_text='Dirección de entrega física o correo de entrega digital.',
    )
    estado = models.CharField(
        max_length=20,
        choices=EstadoPedido.choices,
        default=EstadoPedido.PENDIENTE,
        help_text='Estado logístico actual del pedido.',
    )
    notas = models.TextField(
        blank=True,
        default='',
        help_text='Instrucciones opcionales de entrega o dedicatoria.',
    )
    # Relación N:M: un pedido incluye uno o varios libros del catálogo
    libros = models.ManyToManyField(
        Libro,
        related_name='pedidos',
        help_text='Libros incluidos en el pedido.',
    )
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-creado_en']
        verbose_name = 'Pedido'
        verbose_name_plural = 'Pedidos'

    def save(self, *args, **kwargs):
        """Autogenera un folio único (ej. PED-2026-A1B2) si se crea sin folio explícito."""
        if not self.folio:
            year = timezone.localdate().year
            suffix = uuid.uuid4().hex[:6].upper()
            self.folio = f'PED-{year}-{suffix}'
        super().save(*args, **kwargs)

    @property
    def total_clp(self) -> Decimal:
        """Calcula el monto total en CLP sumando los precios reales de los libros en BD."""
        return sum((libro.precio_clp for libro in self.libros.all()), Decimal('0'))

    def __str__(self) -> str:
        """Retorna folio y cliente del pedido."""
        return f'{self.folio} - {self.cliente_nombre}'
