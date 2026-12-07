"""Registro de los 4 modelos de Boreal Libros en Django Admin."""
from django.contrib import admin

from .models import Autor, Genero, Libro, Pedido


@admin.register(Autor)
class AutorAdmin(admin.ModelAdmin):
    """Vista administrativa para autores."""

    list_display = ('nombre', 'nacionalidad', 'anio_nacimiento')
    search_fields = ('nombre', 'nacionalidad')


@admin.register(Genero)
class GeneroAdmin(admin.ModelAdmin):
    """Vista administrativa para géneros literarios."""

    list_display = ('nombre', 'slug', 'color_hex')
    search_fields = ('nombre', 'slug')


@admin.register(Libro)
class LibroAdmin(admin.ModelAdmin):
    """Vista administrativa para catálogo de libros."""

    list_display = ('isbn', 'titulo', 'autor', 'formato', 'precio_clp', 'stock', 'destacado')
    list_filter = ('formato', 'destacado', 'autor')
    search_fields = ('isbn', 'titulo', 'autor__nombre')


@admin.register(Pedido)
class PedidoAdmin(admin.ModelAdmin):
    """Vista administrativa para pedidos de clientes."""

    list_display = ('folio', 'cliente_nombre', 'cliente_email', 'estado', 'creado_en')
    list_filter = ('estado',)
    search_fields = ('folio', 'cliente_nombre', 'cliente_email')
