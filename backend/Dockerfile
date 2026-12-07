# Imagen base oficial de Python 3.12 ligera para producción
FROM python:3.12-slim

# Evita archivos .pyc en disco y fuerza logs en tiempo real hacia stdout/stderr (Render Logs)
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Dependencias del sistema requeridas para psycopg2 (PostgreSQL) y healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 \
    libpq-dev \
    gcc \
    curl \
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

# Principio de mínimo privilegio: ejecutar el contenedor como usuario no-root
RUN useradd --create-home --shell /bin/bash appuser \
    && chown -R appuser:appuser /app

USER appuser

EXPOSE 8000

ENTRYPOINT ["/app/entrypoint.sh"]
