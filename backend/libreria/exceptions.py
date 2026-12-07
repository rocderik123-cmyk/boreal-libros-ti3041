"""
Manejador global de excepciones para la API de Boreal Libros.

Transforma todas las fallas (400, 401, 403, 404, 500 y ProtectedError de Django)
en respuestas JSON consistentes y comprensibles en español.
"""

import logging

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models.deletion import ProtectedError
from django.http import Http404
from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def _resolve_error_title(status_code: int) -> str:
    """Devuelve un título estándar en español para el código de estado HTTP."""
    titles = {
        status.HTTP_400_BAD_REQUEST: 'Error de validación o solicitud inválida',
        status.HTTP_401_UNAUTHORIZED: 'Autenticación requerida (Token JWT faltante o inválido)',
        status.HTTP_403_FORBIDDEN: 'Permisos insuficientes para realizar esta acción',
        status.HTTP_404_NOT_FOUND: 'Recurso no encontrado',
        status.HTTP_405_METHOD_NOT_ALLOWED: 'Método HTTP no permitido',
        status.HTTP_500_INTERNAL_SERVER_ERROR: 'Error interno del servidor',
    }
    return titles.get(status_code, 'Error al procesar la solicitud')


def custom_exception_handler(exc, context):
    """
    Intercepta excepciones de Django y DRF para responder siempre con la estructura:
    {
      "status_code": <int>,
      "error": "<título>",
      "detail": "<mensaje legible>",
      "errors": <detalle opcional>
    }
    """
    # Capturar ProtectedError cuando se intenta borrar un Autor con libros publicados
    if isinstance(exc, ProtectedError):
        return Response(
            {
                'status_code': status.HTTP_400_BAD_REQUEST,
                'error': 'Restricción de integridad referencial',
                'detail': (
                    'No se puede eliminar este autor porque aún tiene libros '
                    'registrados en el catálogo. Reasigna o elimina sus libros primero.'
                ),
                'errors': {
                    'protected_objects': len(exc.protected_objects),
                },
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    if isinstance(exc, DjangoValidationError):
        return Response(
            {
                'status_code': status.HTTP_400_BAD_REQUEST,
                'error': _resolve_error_title(status.HTTP_400_BAD_REQUEST),
                'detail': 'Los datos enviados no cumplen las validaciones del modelo.',
                'errors': exc.message_dict if hasattr(exc, 'message_dict') else exc.messages,
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    response = exception_handler(exc, context)
    if response is not None:
        raw_data = response.data
        detail_message = 'La solicitud no pudo procesarse correctamente.'

        if isinstance(raw_data, dict):
            if 'detail' in raw_data:
                detail_message = str(raw_data['detail'])
            elif raw_data:
                first_key = next(iter(raw_data))
                first_val = raw_data[first_key]
                if isinstance(first_val, list) and first_val:
                    detail_message = f'{first_key}: {first_val[0]}'
                else:
                    detail_message = f'{first_key}: {first_val}'
        elif isinstance(raw_data, list) and raw_data:
            detail_message = str(raw_data[0])

        if isinstance(exc, Http404):
            detail_message = 'El registro solicitado no existe o fue eliminado.'

        response.data = {
            'status_code': response.status_code,
            'error': _resolve_error_title(response.status_code),
            'detail': detail_message,
            'errors': raw_data,
        }
        return response

    # Cualquier excepción inesperada queda registrada y retorna JSON 500 seguro
    logger.exception('Excepción no controlada en Boreal Libros API: %s', exc)
    code = exc.status_code if isinstance(exc, APIException) else status.HTTP_500_INTERNAL_SERVER_ERROR
    return Response(
        {
            'status_code': code,
            'error': _resolve_error_title(code),
            'detail': 'Ocurrió un error interno inesperado en el servidor.',
            'errors': None,
        },
        status=code,
    )
