"""
Comando idempotente 'seed_demo' para inicializar Boreal Libros de forma segura.

Carga los datos de prueba desde fixtures/datos_iniciales.json mediante loaddata
únicamente si todavía no hay autores registrados, resetea secuencias en PostgreSQL
y asegura los usuarios demo para autenticación JWT.
"""

import os

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.core.management.color import no_style
from django.db import connection

from libreria.models import Autor, Genero, Libro, Pedido

User = get_user_model()


class Command(BaseCommand):
    """Puebla el catálogo inicial de libros y crea cuentas JWT demo sin duplicar datos."""

    help = 'Carga datos_iniciales.json (loaddata) y crea usuarios demo JWT de forma idempotente.'

    def handle(self, *args, **options):
        """Ejecuta carga inicial si la base está vacía y asegura usuarios demo."""
        if Autor.objects.count() == 0:
            self.stdout.write(self.style.NOTICE('Cargando fixtures datos_iniciales.json con loaddata...'))
            call_command('loaddata', 'datos_iniciales', verbosity=1)
            self._reset_postgres_sequences()
            self.stdout.write(self.style.SUCCESS('Catálogo inicial de Boreal Libros cargado.'))
        else:
            self.stdout.write(
                self.style.WARNING('El catálogo ya posee registros; se omite loaddata.')
            )

        self._ensure_demo_users()

    def _reset_postgres_sequences(self):
        """
        Sincroniza los contadores autoincrementales en PostgreSQL después de loaddata
        para evitar colisiones de llaves primarias al crear registros vía POST.
        """
        if connection.vendor != 'postgresql':
            return

        sequence_sql = connection.ops.sequence_reset_sql(
            no_style(),
            [Autor, Genero, Libro, Pedido],
        )
        if sequence_sql:
            with connection.cursor() as cursor:
                for sql in sequence_sql:
                    cursor.execute(sql)

    def _ensure_demo_users(self):
        """Crea cuentas de acceso demo para probar JWT en el frontend."""
        admin_username = os.environ.get('DEMO_ADMIN_USER', 'admin')
        admin_password = os.environ.get('DEMO_ADMIN_PASSWORD', 'Inacap2026*')
        oper_username = os.environ.get('DEMO_OPERADOR_USER', 'operador')
        oper_password = os.environ.get('DEMO_OPERADOR_PASSWORD', 'Operador2026*')

        if not User.objects.filter(username=admin_username).exists():
            User.objects.create_superuser(
                username=admin_username,
                email='admin@boreallibros.cl',
                password=admin_password,
                first_name='Administrador',
                last_name='Boreal Libros',
            )
            self.stdout.write(self.style.SUCCESS(f'Superusuario JWT "{admin_username}" creado.'))

        if not User.objects.filter(username=oper_username).exists():
            User.objects.create_user(
                username=oper_username,
                email='operador@boreallibros.cl',
                password=oper_password,
                first_name='Operador',
                last_name='Librería',
                is_staff=False,
            )
            self.stdout.write(self.style.SUCCESS(f'Usuario operador JWT "{oper_username}" creado.'))
