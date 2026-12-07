@echo off
chcp 65001 >nul
title Boreal Libros - Instalador y Arranque Automatico

echo ============================================================
echo   Boreal Libros (INACAP TI3041) - Arranque Automatico
echo ============================================================
echo.

REM Detecta automaticamente la carpeta donde esta este archivo (C:, D:, Escritorio, etc.)
set "ROOT=%~dp0"
set "BACKEND=%ROOT%backend"
set "FRONTEND=%ROOT%frontend"

echo [1/5] Carpeta detectada: %ROOT%

REM Verificar Python (python o py)
set "PY_CMD="
where python >nul 2>nul && set "PY_CMD=python"
if "%PY_CMD%"=="" (
    where py >nul 2>nul && set "PY_CMD=py"
)
if "%PY_CMD%"=="" (
    echo.
    echo [ERROR] No se encontro Python en este computador.
    echo Descargalo desde https://www.python.org/downloads/ y marca "Add Python to PATH".
    pause
    exit /b 1
)

REM Verificar Node / npm
where npm >nul 2>nul
if errorlevel 1 (
    echo.
    echo [ERROR] No se encontro Node.js / npm en este computador.
    echo Descargalo desde https://nodejs.org/ ^(version LTS^).
    pause
    exit /b 1
)

echo [2/5] Configurando Backend Django...
cd /d "%BACKEND%"
if not exist ".venv\Scripts\python.exe" (
    echo     - Creando entorno virtual .venv...
    %PY_CMD% -m venv .venv
    if errorlevel 1 (
        echo [ERROR] No se pudo crear el entorno virtual .venv.
        pause
        exit /b 1
    )
    echo     - Instalando librerias Python ^(solo la primera vez^)...
    ".venv\Scripts\python.exe" -m pip install --upgrade pip >nul
    ".venv\Scripts\pip.exe" install -r requirements.txt
    if errorlevel 1 (
        echo [ERROR] Fallo la instalacion de requirements.txt.
        pause
        exit /b 1
    )
) else (
    echo     - Entorno virtual .venv listo.
)

echo [3/5] Aplicando migraciones y cargando libros de ejemplo...
".venv\Scripts\python.exe" manage.py migrate
if errorlevel 1 (
    echo [ERROR] Fallo manage.py migrate.
    pause
    exit /b 1
)
".venv\Scripts\python.exe" manage.py seed_demo

echo [4/5] Configurando Frontend React...
cd /d "%FRONTEND%"
if not exist "node_modules" (
    echo     - Instalando librerias de React ^(npm install, solo la primera vez^)...
    call npm install
    if errorlevel 1 (
        echo [ERROR] Fallo npm install.
        pause
        exit /b 1
    )
) else (
    echo     - Dependencias node_modules listas.
)

echo [5/5] Abriendo Backend (puerto 8000) y Frontend (puerto 5173)...
start "Boreal Libros Backend (NO CERRAR)" /D "%BACKEND%" cmd /k ".venv\Scripts\python.exe manage.py runserver 8000"
start "Boreal Libros Frontend (NO CERRAR)" /D "%FRONTEND%" cmd /k "npm run dev"

timeout /t 4 /nobreak >nul
start "" "http://localhost:5173"

echo.
echo ============================================================
echo   LISTO! Tu libreria digital ya esta corriendo.
echo   - Pagina Web: http://localhost:5173
echo   - API Salud:  http://localhost:8000/api/v1/health/
echo   - Login Demo JWT: admin / Inacap2026*
echo ============================================================
echo.
pause
