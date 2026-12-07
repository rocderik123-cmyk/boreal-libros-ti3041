"""
Enrutamiento raíz de Boreal Libros Backend.

Expone la ruta raíz informativa en JSON, panel administrativo de Django,
endpoints de la API v1 y manejadores globales 404/500 en JSON puro.
"""

from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def api_root_info(request):
    """Endpoint raíz informativo para validar rápidamente el servicio en Render."""
    return JsonResponse(
        {
            'status_code': 200,
            'servicio': 'Boreal Libros API REST (INACAP TI3041)',
            'version': '1.0.0',
            'endpoints': {
                'health': '/api/v1/health/',
                'dashboard': '/api/v1/dashboard/',
                'autores': '/api/v1/autores/',
                'generos': '/api/v1/generos/',
                'libros': '/api/v1/libros/',
                'pedidos': '/api/v1/pedidos/',
                'auth_login': '/api/v1/auth/login/',
                'auth_refresh': '/api/v1/auth/refresh/',
                'auth_me': '/api/v1/auth/me/',
            },
        },
        status=200,
    )


def json_404_handler(request, exception=None):
    """Devuelve error 404 en JSON estructurado ante rutas inexistentes."""
    return JsonResponse(
        {
            'status_code': 404,
            'error': 'Recurso no encontrado',
            'detail': f'La ruta solicitada ({request.path}) no existe en la API.',
        },
        status=404,
    )


def json_500_handler(request):
    """Devuelve error 500 en JSON estructurado ante fallas internas del servidor."""
    return JsonResponse(
        {
            'status_code': 500,
            'error': 'Error interno del servidor',
            'detail': 'Ocurrió un error inesperado al procesar la solicitud.',
        },
        status=500,
    )


urlpatterns = [
    path('', api_root_info, name='api-root'),
    path('admin/', admin.site.urls),
    path('api/v1/', include('libreria.urls')),
]

handler404 = 'config.urls.json_404_handler'
handler500 = 'config.urls.json_500_handler'
