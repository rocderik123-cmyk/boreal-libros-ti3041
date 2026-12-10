# Bitácora de Ingeniería y Trazabilidad IA (`BITACORA_IA.md`)

**Asignatura:** Programación Back End (TI3041) — INACAP  
**Docente:** Helton Smith Bustos Sáez  
**Proyecto:** Boreal Libros — Librería Digital Full-Stack Desacoplada  
**Herramienta IA:** Antigravity 

---

## 1. Arquitectura y Justificación Técnica

El sistema **Boreal Libros** separa por completo la capa de presentación (React SPA) del servicio de datos y reglas de negocio (Django REST Framework + PostgreSQL):

```mermaid
flowchart LR
  U[Navegador Usuario] --> FE[Frontend React SPA<br/>Vitrina + Carrito + Gestión CRUD<br/>Render Static / Netlify / Vercel]
  FE -->|Axios JSON + Bearer JWT| BE[Backend Django REST + Gunicorn<br/>Contenedor Docker en Render.com]
  BE -->|dj-database-url + psycopg2| DB[(PostgreSQL Gestionado<br/>SQLite bloqueado en prod)]
```

### Modelo Relacional (4 Entidades ORM)

```mermaid
erDiagram
  AUTOR ||--o{ LIBRO : "1:N (PROTECT)"
  LIBRO }o--o{ GENERO : "N:M (ManyToManyField)"
  PEDIDO }o--o{ LIBRO : "N:M (ManyToManyField)"
```

**Justificación de decisiones clave:**
1. **`on_delete=models.PROTECT` en `Libro.autor`:** Protege la integridad del catálogo impidiendo borrar un autor que todavía posee libros publicados; obliga a reasignar o depurar sus obras primero.
2. **Validación estricta de stock en `PedidoSerializer`:** El total (`total_clp`) se calcula exclusivamente desde los precios reales en la base de datos y se rechaza con `400 Bad Request` cualquier intento de comprar libros con `stock = 0`.
3. **Autenticación híbrida (`IsAuthenticatedOrReadOnly` + `SimpleJWT`):** Permite explorar la vitrina de libros libremente (`GET`), pero exige token `Bearer` para mutaciones (`POST`, `PUT`, `PATCH`, `DELETE`) y `/api/v1/auth/me/`.
4. **Prohibición de SQLite en producción:** `build_database_config` en `backend/config/settings.py` lanza `ImproperlyConfigured` si `DEBUG=False` y falta `DATABASE_URL` o apunta a `sqlite`.

---

## 2. Transcripción de Prompts Utilizados

### Prompt 1 — Modelado ORM y Semillas (`models.py` + `datos_iniciales.json`)
> *"Diseña un modelo relacional en Django para una Librería Digital llamada Boreal Libros con 4 entidades: `Autor` (1:N con `PROTECT`), `Genero` (N:M con color hexadecimal), `Libro` y `Pedido` (N:M con cálculo de total en CLP). Agrega comentarios pedagógicos en español en cada clase y método, además de un fixture JSON con autores reales y un comando `seed_demo` idempotente."*

### Prompt 2 — API RESTful, Filtros SQL y Manejo de Errores (`serializers.py`, `views.py`, `exceptions.py`)
> *"Implementa ViewSets CRUD completos con `select_related`, `prefetch_related` y `annotate` para evitar consultas N+1, filtros reales por query params (`?buscar=`, `?autor=`, `?genero=`, `?formato=`), respuesta JSON 200 OK al eliminar (`JsonDeleteMixin`), manejador de excepciones JSON para `400/401/404/500` capturando `ProtectedError`, y endpoint `/health/` ejecutando `SELECT 1` real."*

### Prompt 3 — Docker, Render.com y Seguridad JWT (`Dockerfile`, `entrypoint.sh`, `render.yaml`)
> *"Crea un `Dockerfile` con `python:3.12-slim`, `libpq`, `WhiteNoise`, normalización LF de `entrypoint.sh`, usuario no-root `appuser` y `Gunicorn` en `$PORT`. Agrega `djangorestframework-simplejwt` (`/auth/login/`, `/auth/refresh/`, `/auth/me/`) y un Blueprint `render.yaml` para desplegar PostgreSQL, Backend Docker y Frontend Static Site."*

### Prompt 4 — Frontend Comercial + Panel CRUD (`StorefrontView.jsx`, `AdminPanelView.jsx`)
> *"Construye una SPA moderna en React + Vite + Tailwind CSS con estética de librería boutique: vitrina con portadas (y respaldo tipográfico de tapa dura si falla la imagen), filtros conectados a la API, ficha detallada (`GET /libros/{id}/`), carrito conectado a `POST /pedidos/`, modal de login JWT con botón demo y panel administrativo CRUD de 4 pestañas."*

---

## 3. Bitácora de Errores Detectados y Refactorizaciones (Antes vs. Después)

### Caso 1: Saltos de línea CRLF desde Windows rompiendo `entrypoint.sh` en Docker
- **Problema:** Los archivos creados en Windows guardan saltos `\r\n` (CRLF), haciendo que el contenedor Linux en Render falle al arrancar con `no such file or directory`.
- **Antes (Fallaba en Linux):** `COPY . /app/` y `chmod +x /app/entrypoint.sh` sin limpiar `\r`.
- **Después (Corregido en `backend/Dockerfile` y `.gitattributes`):**
  ```dockerfile
  RUN sed -i 's/\r$//' /app/entrypoint.sh && chmod +x /app/entrypoint.sh
  RUN useradd --create-home --shell /bin/bash appuser && chown -R appuser:appuser /app
  USER appuser
  ```

### Caso 2: `ProtectedError` devolvía HTTP 500 HTML al intentar borrar un `Autor` con libros
- **Problema:** Al tener `on_delete=models.PROTECT`, borrar un autor con obras lanzaba `ProtectedError`, que DRF no captura por defecto.
- **Antes:** El servidor devolvía `500 Internal Server Error` sin mensaje útil para el usuario.
- **Después (Corregido en `backend/libreria/exceptions.py`):**
  ```python
  if isinstance(exc, ProtectedError):
      return Response(
          {
              'status_code': status.HTTP_400_BAD_REQUEST,
              'error': 'Restricción de integridad referencial',
              'detail': 'No se puede eliminar este autor porque aún tiene libros registrados en el catálogo.',
          },
          status=status.HTTP_400_BAD_REQUEST,
      )
  ```

### Caso 3: Fallback silencioso a SQLite en producción
- **Problema:** Plantillas básicas usan `DATABASE_URL` con respaldo silencioso a `sqlite3`, lo cual violaría la pauta si falta la variable en Render.
- **Después (`backend/config/settings.py`):** Se creó `build_database_config(debug, database_url, base_dir)` que lanza `ImproperlyConfigured` si `DEBUG=False` y no hay una cadena `postgresql` o `mysql`.

### Caso 4: Consultas N+1 y recarga de imágenes externas caídas en tarjetas de libros
- **Problema:**
  1. Contar libros por autor/género en serializers disparaba 1 consulta SQL por cada fila.
  2. Portadas externas sin URL o bloqueadas dejaban íconos de imagen rota al crear libros nuevos.
- **Después:**
  1. `AutorViewSet` y `GeneroViewSet` usan `.annotate(libros_count=Count('libros', distinct=True))`; `LibroViewSet` usa `.select_related('autor').prefetch_related('generos')`.
  2. `BookCover.jsx` maneja `onError` y dibuja automáticamente una portada de tapa dura con título, autor y color del género.

### Caso 5: Secuencias PostgreSQL desfasadas tras `loaddata` y renovación de JWT en React
- **Problema:** Insertar PKs fijas en PostgreSQL vía `loaddata` no actualiza el secuenciador `SERIAL` para el siguiente `POST`. Además, un token JWT expirado en vivo podía cortar la demo.
- **Después:** `seed_demo.py` ejecuta `connection.ops.sequence_reset_sql(...)` tras `loaddata`, y `frontend/src/api/client.js` intercepta errores `401` para renovar el token usando `/auth/refresh/`.


## 4. Reflexiones de Aprendizaje y Lecciones Obtenidas

1. **Auditar a la IA en lugar de copiar y pegar:** La IA acelera la estructura inicial, pero introduce supuestos peligrosos si no se revisan (como respaldos silenciosos a SQLite, archivos `.sh` con saltos de línea CRLF de Windows o errores 500 HTML cuando falla `PROTECT`). Probar cada flujo con casos reales y tests automatizados permitió detectar y corregir esas fallas antes de llegar a producción.
2. **Arquitectura desacoplada real:** Separar React (SPA) de Django REST + PostgreSQL obligó a comprender en la práctica cómo viajan los datos en JSON, cómo se configura CORS entre dominios distintos, por qué las variables de entorno (`SECRET_KEY`, `DATABASE_URL`, `VITE_API_URL`) protegen los secretos fuera de Git y por qué el servidor siempre debe recalcular reglas críticas (como precios, totales y stock).
3. **Contenerización y despliegue productivo:** Pasar de `runserver` a un `Dockerfile` con `Gunicorn`, `WhiteNoise`, usuario sin privilegios (`appuser`) y `entrypoint.sh` idempotente demostró cómo garantizar que la aplicación se comporte igual en el computador local y en Render.com.
4. **Seguridad práctica con JWT:** Implementar `SimpleJWT` con lectura abierta para explorar la tienda y escritura protegida con `Authorization: Bearer <token>` (además de renovación automática ante `401`) consolidó el flujo completo de autenticación stateless entre cliente y servidor.
