# Imagen base oficial de Python 3.12 ligera para producción
FROM python:3.12-slim

# Evita archivos .pyc en disco y fuerza logs en tiempo real hacia stdout/stderr (Render Logs)
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Dependencias del sistema: PostgreSQL embebido, psycopg2, curl y gosu
RUN apt-get update && apt-get install -y --no-install-recommends \
    postgresql \
    postgresql-client \
    libpq5 \
    libpq-dev \
    gcc \
    curl \
    gosu \
    && rm -rf /var/lib/apt/lists/*

# Instalar dependencias Python aprovechando la caché de Docker
COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r /app/requirements.txt

# Copiar código fuente del backend Django
COPY . /app/

# Normalizar saltos de línea (CRLF -> LF) para evitar errores de arranque en Linux desde Windows
RUN sed -i 's/\r$//' /app/entrypoint.sh && chmod +x /app/entrypoint.sh

# Recolectar archivos estáticos con WhiteNoise usando variables temporales de compilación
RUN DEBUG=True SECRET_KEY=docker-build-collectstatic-key \
    python manage.py collectstatic --noinput

# Usuario no-root para ejecutar Django/Gunicorn
RUN useradd --create-home --shell /bin/bash appuser \
    && chown -R appuser:appuser /app

# Script de arranque: inicia PostgreSQL interno, crea usuario/BD y cede control a appuser
RUN printf '#!/bin/bash\n\
set -e\n\
service postgresql start\n\
until pg_isready -h 127.0.0.1 -p 5432 -U postgres; do sleep 1; done\n\
su - postgres -c "psql -tc \"SELECT 1 FROM pg_roles WHERE rolname='\''boreal_user'\''\" | grep -q 1 || psql -c \"CREATE USER boreal_user WITH SUPERUSER PASSWORD '\''boreal_pass'\'';\""\n\
su - postgres -c "psql -tc \"SELECT 1 FROM pg_database WHERE datname='\''boreal_libros_db'\''\" | grep -q 1 || psql -c \"CREATE DATABASE boreal_libros_db OWNER boreal_user;\""\n\
exec gosu appuser /app/entrypoint.sh\n' > /app/start.sh && chmod +x /app/start.sh

EXPOSE 8000 5432

ENTRYPOINT ["/app/start.sh"]