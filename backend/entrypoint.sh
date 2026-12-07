#!/bin/sh
# Script de arranque en producción para Boreal Libros (Render / Docker)

set -e

echo "[Boreal Libros] Aplicando migraciones de base de datos..."
python manage.py migrate --noinput

# Carga inicial idempotente de libros, autores, géneros y usuarios demo
if [ "${AUTO_SEED:-True}" = "True" ] || [ "${AUTO_SEED:-True}" = "true" ]; then
  echo "[Boreal Libros] Verificando datos semilla (seed_demo)..."
  python manage.py seed_demo
fi

echo "[Boreal Libros] Iniciando Gunicorn en puerto ${PORT:-8000}..."
exec gunicorn config.wsgi:application \
  --bind "0.0.0.0:${PORT:-8000}" \
  --workers "${WEB_CONCURRENCY:-2}" \
  --timeout 120 \
  --access-logfile - \
  --error-logfile -
