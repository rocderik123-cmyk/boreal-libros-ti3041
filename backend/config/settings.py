"""
Configuración central de Django para Boreal Libros (INACAP TI3041).

Administra variables de entorno seguras, CORS para React JS, autenticación JWT
con SimpleJWT, archivos estáticos con WhiteNoise y bloqueo estricto de SQLite
cuando el sistema corre en modo producción (DEBUG=False).
"""

from datetime import timedelta
from pathlib import Path
import os

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

# Ruta base del directorio backend/
BASE_DIR = Path(__file__).resolve().parent.parent


def _env_bool(name: str, default: bool = False) -> bool:
    """Convierte una variable de entorno en booleano ('True', '1', 'yes')."""
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in ('1', 'true', 'yes', 'on')


def _env_list(name: str, default: str = '') -> list[str]:
    """Separa una variable de entorno por comas y descarta elementos vacíos."""
    raw = os.environ.get(name, default)
    return [item.strip() for item in raw.split(',') if item.strip()]


def build_database_config(debug: bool, database_url: str | None, base_dir: Path) -> dict:
    """
    Construye el diccionario DATABASES aplicando la regla de producción de la pauta:
    - En producción (debug=False): exige DATABASE_URL y bloquea cualquier motor SQLite.
    - En desarrollo (debug=True): usa DATABASE_URL si existe o SQLite local solo para pruebas.
    """
    cleaned_url = (database_url or '').strip()

    if not debug:
        if not cleaned_url:
            raise ImproperlyConfigured(
                'Error de configuración en producción (DEBUG=False): debes definir '
                'DATABASE_URL con PostgreSQL o MySQL. SQLite está prohibido en producción.'
            )

        parsed = dj_database_url.parse(
            cleaned_url,
            conn_max_age=600,
            ssl_require=_env_bool('DB_SSL_REQUIRE', default=False),
        )
        engine = parsed.get('ENGINE', '').lower()
        allowed_engines = ('postgresql', 'postgis', 'mysql')
        if not any(token in engine for token in allowed_engines):
            raise ImproperlyConfigured(
                f'Motor de base de datos no permitido en producción ({engine}). '
                'SQLite está descartado; configura PostgreSQL o MySQL en DATABASE_URL.'
            )
        return {'default': parsed}

    # Modo desarrollo / pruebas locales (DEBUG=True)
    if cleaned_url:
        return {
            'default': dj_database_url.parse(cleaned_url, conn_max_age=600)
        }

    return {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': base_dir / 'db.sqlite3',
        }
    }


# Modo depuración: False en Render/Docker; True por defecto solo en desarrollo local
DEBUG = _env_bool('DEBUG', default=True)

# Clave secreta leída desde entorno; nunca se exponen secretos reales en Git
SECRET_KEY = os.environ.get('SECRET_KEY')
if not SECRET_KEY:
    if DEBUG:
        SECRET_KEY = 'dev-only-insecure-key-boreal-libros-inacap-ti3041'
    else:
        raise ImproperlyConfigured(
            'SECRET_KEY no puede quedar vacía cuando DEBUG=False.'
        )

# Hosts permitidos: combina variable de entorno y el hostname automático de Render
ALLOWED_HOSTS = _env_list('ALLOWED_HOSTS', default='localhost,127.0.0.1,testserver')
render_host = os.environ.get('RENDER_EXTERNAL_HOSTNAME', '').strip()
if render_host and render_host not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(render_host)

# Aplicaciones instaladas: Django + CORS + DRF + SimpleJWT + app de librería
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'corsheaders',
    'rest_framework',
    'rest_framework_simplejwt',
    'libreria',
]

# Middlewares ordenados con WhiteNoise y CorsMiddleware arriba de CommonMiddleware
MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

# Base de datos validada mediante build_database_config
DATABASES = build_database_config(
    debug=DEBUG,
    database_url=os.environ.get('DATABASE_URL'),
    base_dir=BASE_DIR,
)

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# Regionalización chilena y zona horaria local
LANGUAGE_CODE = 'es-cl'
TIME_ZONE = 'America/Santiago'
USE_I18N = True
USE_TZ = True

# Archivos estáticos servidos con WhiteNoise dentro del contenedor
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STORAGES = {
    'staticfiles': {
        'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage',
    },
}

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Política CORS para el Frontend React desacoplado (localhost o SaaS HTTPS)
CORS_ALLOW_ALL_ORIGINS = _env_bool('CORS_ALLOW_ALL_ORIGINS', default=True)
CORS_ALLOWED_ORIGINS = _env_list(
    'CORS_ALLOWED_ORIGINS',
    default='http://localhost:5173,http://127.0.0.1:5173',
)

# Configuración global de Django REST Framework
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    # Lectura GET pública para vitrina; escritura POST/PUT/PATCH/DELETE protegida por JWT
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticatedOrReadOnly',
    ),
    'DEFAULT_RENDERER_CLASSES': (
        'rest_framework.renderers.JSONRenderer',
    ),
    'DEFAULT_PARSER_CLASSES': (
        'rest_framework.parsers.JSONParser',
    ),
    'EXCEPTION_HANDLER': 'libreria.exceptions.custom_exception_handler',
}

# Configuración SimpleJWT (+10 pts bonificación)
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(hours=4),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': False,
    'BLACKLIST_AFTER_ROTATION': False,
    'AUTH_HEADER_TYPES': ('Bearer',),
}

# Reconocer HTTPS detrás del proxy inverso de Render
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
