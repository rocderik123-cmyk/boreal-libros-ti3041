"""Configuración de la aplicación libreria dentro de Boreal Libros."""
from django.apps import AppConfig


class LibreriaConfig(AppConfig):
    """Registra metadatos de la app de librería digital."""

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'libreria'
    verbose_name = 'Boreal Libros - Catálogo y Pedidos'
