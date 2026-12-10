# Boreal Libros — Librería Digital Full-Stack (INACAP TI3041)

**Asignatura:** Programación Back End (TI3041) — INACAP  
**Docente:** Helton Smith Bustos Sáez  
**Arquitectura:** Django REST Framework + SimpleJWT + Docker + PostgreSQL (Render) + React JS (Vite + Tailwind CSS)

---

## 1. Enlaces Productivos y Entregables (Completar tras desplegar en Render)

- **Repositorio Git:** `https://github.com/rocderik123-cmyk/boreal-libros-ti3041`
- **Backend API en Render.com:** `https://boreal-api-z5e2.onrender.com/api/v1/`
- **Healthcheck PostgreSQL:** `https://boreal-api-z5e2.onrender.com/api/v1/health/`
- **Frontend SaaS (Render Static / Netlify / Vercel):** `https://boreal-web-7szg.onrender.com`
- **Bitácora de IA Obligatoria:** [`BITACORA_IA.md`](./BITACORA_IA.md)

### Credenciales Demo JWT (creadas por `seed_demo`)
| Rol | Usuario | Contraseña |
| :--- | :--- | :--- |
| Administrador Librería | `admin` | `Inacap2026*` |
| Operador Ventas | `operador` | `Operador2026*` |

---

## 2. Arranque Rápido en Windows

### Opción Fácil (1 clic)
Haz doble clic en **`INICIAR_PROYECTO.bat`**: detecta la carpeta automáticamente, instala todo la primera vez, carga las semillas y abre el navegador en `http://localhost:5173`.

### Opción Manual (2 terminales desde la raíz del proyecto)
1. **Backend:**
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\pip.exe install -r requirements.txt
   .\.venv\Scripts\python.exe manage.py migrate
   .\.venv\Scripts\python.exe manage.py seed_demo
   .\.venv\Scripts\python.exe manage.py runserver 8000
   ```
2. **Frontend:**
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

### Ejecutar Pruebas Automatizadas del Backend
```powershell
cd backend
.\.venv\Scripts\python.exe manage.py test libreria -v 2
```

---

## 3. Endpoints Principales (`/api/v1/`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health/` | Público | Verifica conexión real a BD (`SELECT 1`) y conteos |
| `GET` | `/api/v1/dashboard/` | Público | KPIs de catálogo, stock, ventas y últimos pedidos |
| `POST` | `/api/v1/auth/login/` | Público | Entrega tokens JWT `access` y `refresh` |
| `POST` | `/api/v1/auth/refresh/` | Público | Renueva `access` token expirado |
| `GET` | `/api/v1/auth/me/` | **JWT Bearer** | Valida token y retorna usuario autenticado |
| `GET` | `/api/v1/libros/` y `/{id}/` | Público | Catálogo filtrable (`?buscar=`, `?autor=`, `?genero=`, `?formato=`) |
| `POST/PUT/PATCH/DELETE` | `/api/v1/libros/` | **JWT Bearer** | Gestión completa de libros |
| `GET/POST/PUT/PATCH/DELETE` | `/api/v1/autores/` | Lectura / **JWT** | Gestión de autores (`PROTECT` si posee libros) |
| `GET/POST/PUT/PATCH/DELETE` | `/api/v1/generos/` | Lectura / **JWT** | Géneros literarios N:M |
| `GET/POST/PUT/PATCH/DELETE` | `/api/v1/pedidos/` | Lectura / **JWT** | Órdenes de compra N:M con validación de stock |

---

## 4. Despliegue en Render.com (Frontend SaaS) y Empaquetado Limpio

1. Sube esta carpeta a un repositorio nuevo de GitHub.
2. En [https://dashboard.render.com](https://dashboard.render.com) → **New +** → **Blueprint** → selecciona tu repositorio. Render creará `boreal-postgres`, `boreal-api` (Docker) y `boreal-web` (Static Site) automáticamente desde `render.yaml`.
3. Verifica `https://TU-BACKEND.onrender.com/api/v1/health/` (`"database": "PostgreSQL (Producción)"`), actualiza `VITE_API_URL` en `boreal-web` si tu URL cambió y redepliega el frontend.
4. Pega tus URLs en la Sección 1 de este `README.md` y genera el ZIP limpio para subir al Ambiente de Aprendizaje:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\empaquetar_entrega.ps1
   ```
