#!/usr/bin/env python
"""Utilidad de línea de comandos de Django para gestionar el proyecto Boreal Libros."""
import os
import sys


def main():
    """Punto de entrada principal para ejecutar comandos administrativos de Django."""
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            'No se pudo importar Django. Verifica que el entorno virtual esté '
            'activado y las dependencias de requirements.txt estén instaladas.'
        ) from exc
    execute_from_command_line(sys.argv)


if __name__ == '__main__':
    main()
