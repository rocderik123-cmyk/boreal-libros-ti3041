"""
Suite de pruebas automatizadas del Backend Boreal Libros (INACAP TI3041).

Verifica:
1. Bloqueo estricto contra SQLite cuando DEBUG=False (producción en Render).
2. Carga limpia de fixtures JSON mediante loaddata y relaciones 1:N / N:M.
3. Endpoints públicos (/health/, /dashboard/, /libros/) y respuesta 404 en JSON.
4. Protección JWT: rechazo 401 sin token y acceso 200/201 con Bearer token.
5. Ciclo CRUD completo de Libro (POST, GET por ID, PATCH, DELETE JSON).
6. Reglas de negocio 400 Bad Request:
   - ProtectedError al intentar eliminar un Autor que posee libros.
   - Bloqueo al crear un Pedido con un libro sin stock (stock=0).
"""

from pathlib import Path

from django.contrib.auth import get_user_model
from django.core.exceptions import ImproperlyConfigured
from django.core.management import call_command
from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from config.settings import build_database_config
from libreria.models import Autor, Genero, Libro, Pedido

User = get_user_model()


class DatabaseProductionGuardTests(TestCase):
    """Valida que la configuración de producción impida usar SQLite."""

    def test_produccion_sin_database_url_falla(self):
        """Con DEBUG=False y DATABASE_URL vacía, debe lanzar ImproperlyConfigured."""
        with self.assertRaises(ImproperlyConfigured):
            build_database_config(debug=False, database_url='', base_dir=Path('.'))

    def test_produccion_con_sqlite_falla(self):
        """Con DEBUG=False y SQLite en DATABASE_URL, debe lanzar ImproperlyConfigured."""
        with self.assertRaises(ImproperlyConfigured):
            build_database_config(
                debug=False,
                database_url='sqlite:///db.sqlite3',
                base_dir=Path('.'),
            )

    def test_produccion_con_postgresql_es_valida(self):
        """Con DEBUG=False y URL PostgreSQL válida, configura el motor correctamente."""
        cfg = build_database_config(
            debug=False,
            database_url='postgresql://boreal_user:pass@localhost:5432/boreal_libros_db',
            base_dir=Path('.'),
        )
        self.assertIn('postgresql', cfg['default']['ENGINE'])
        self.assertEqual(cfg['default']['NAME'], 'boreal_libros_db')


class LibreriaAPITests(APITestCase):
    """Pruebas integrales de ORM, semillas, CRUD RESTful, reglas de negocio y JWT."""

    def setUp(self):
        """Carga fixtures iniciales mediante loaddata y crea un usuario JWT de prueba."""
        call_command('loaddata', 'datos_iniciales', verbosity=0)
        self.user = User.objects.create_user(
            username='tester_libreria',
            email='tester@boreallibros.cl',
            password='PasswordSegura2026*',
        )

    def _autenticar_jwt(self):
        """Solicita token JWT Bearer real contra POST /api/v1/auth/login/."""
        res = self.client.post(
            reverse('token-obtain-pair'),
            {'username': 'tester_libreria', 'password': 'PasswordSegura2026*'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('access', res.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return res.data

    def test_fixtures_y_relaciones_orm_cargadas(self):
        """Confirma que loaddata pobló los 4 modelos y sus relaciones 1:N y N:M."""
        self.assertEqual(Autor.objects.count(), 5)
        self.assertEqual(Genero.objects.count(), 6)
        self.assertEqual(Libro.objects.count(), 8)
        self.assertEqual(Pedido.objects.count(), 4)

        libro = Libro.objects.get(isbn='978-8401337208')
        self.assertEqual(libro.autor.nombre, 'Isabel Allende')
        self.assertGreaterEqual(libro.generos.count(), 2)

    def test_endpoints_publicos_health_dashboard_y_404_json(self):
        """Valida GET 200 en health/dashboard/filtros y 404 JSON para libro inexistente."""
        health_res = self.client.get(reverse('api-health'))
        self.assertEqual(health_res.status_code, status.HTTP_200_OK)
        self.assertEqual(health_res.data['status'], 'healthy')

        dash_res = self.client.get(reverse('api-dashboard'))
        self.assertEqual(dash_res.status_code, status.HTTP_200_OK)
        self.assertEqual(dash_res.data['kpis']['total_libros'], 8)

        search_res = self.client.get('/api/v1/libros/?buscar=Dune')
        self.assertEqual(search_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(search_res.data), 1)

        not_found = self.client.get('/api/v1/libros/99999/')
        self.assertEqual(not_found.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(not_found.data['status_code'], 404)

    def test_escritura_y_auth_me_requieren_jwt(self):
        """Sin token Bearer, /auth/me/ y POST deben responder 401 Unauthorized."""
        me_anon = self.client.get(reverse('auth-me'))
        self.assertEqual(me_anon.status_code, status.HTTP_401_UNAUTHORIZED)

        post_anon = self.client.post(
            '/api/v1/autores/',
            {'nombre': 'Autor Sin Token', 'nacionalidad': 'Chile'},
            format='json',
        )
        self.assertEqual(post_anon.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_crud_completo_libro_con_jwt(self):
        """Ejecuta ciclo completo POST (201), GET por ID (200), PATCH (200) y DELETE (200)."""
        login_data = self._autenticar_jwt()
        self.assertEqual(login_data['user']['username'], 'tester_libreria')

        me_res = self.client.get(reverse('auth-me'))
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        self.assertTrue(me_res.data['authenticated'])

        autor = Autor.objects.first()
        genero_ids = list(Genero.objects.values_list('id', flat=True)[:2])

        create_res = self.client.post(
            '/api/v1/libros/',
            {
                'isbn': '978-9560000001',
                'titulo': 'Manual de Arquitectura Web',
                'sinopsis': 'Obra de prueba para validar CRUD completo.',
                'precio_clp': '14990',
                'stock': 5,
                'anio_publicacion': 2026,
                'editorial': 'Editorial Boreal',
                'paginas': 240,
                'formato': 'TAPA_BLANDA',
                'portada_url': '',
                'destacado': False,
                'autor': autor.id,
                'generos': genero_ids,
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        nuevo_id = create_res.data['id']
        self.assertEqual(len(create_res.data['generos_detalle']), 2)

        detail_res = self.client.get(f'/api/v1/libros/{nuevo_id}/')
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_res.data['titulo'], 'Manual de Arquitectura Web')

        patch_res = self.client.patch(
            f'/api/v1/libros/{nuevo_id}/',
            {'stock': 12},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data['stock'], 12)

        del_res = self.client.delete(f'/api/v1/libros/{nuevo_id}/')
        self.assertEqual(del_res.status_code, status.HTTP_200_OK)
        self.assertEqual(del_res.data['deleted_id'], nuevo_id)

    def test_protected_error_autor_y_pedido_sin_stock_retornan_400(self):
        """
        Verifica dos reglas 400 Bad Request:
        1) ProtectedError al intentar eliminar un Autor que aún tiene libros.
        2) Rechazo al intentar crear un Pedido con un libro cuyo stock es 0.
        """
        self._autenticar_jwt()

        autor_con_libros = Autor.objects.filter(libros__isnull=False).first()
        del_autor = self.client.delete(f'/api/v1/autores/{autor_con_libros.id}/')
        self.assertEqual(del_autor.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('integridad referencial', del_autor.data['error'].lower())

        libro = Libro.objects.first()
        libro.stock = 0
        libro.save()

        pedido_bad = self.client.post(
            '/api/v1/pedidos/',
            {
                'cliente_nombre': 'Cliente Prueba',
                'cliente_email': 'cliente@correo.cl',
                'direccion_envio': 'Calle Falsa 123',
                'libros': [libro.id],
            },
            format='json',
        )
        self.assertEqual(pedido_bad.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(pedido_bad.data['status_code'], 400)
