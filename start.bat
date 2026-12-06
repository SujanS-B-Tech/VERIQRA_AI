@echo off
setlocal EnableExtensions

set "ROOT_DIR=%~dp0"

echo ========================================================
echo   Veriqra AI - Intelligence Behind Brand Integrity
echo   PHILPZO - THINK BEYOND. CREATE BEYOND.
echo ========================================================
echo.

where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python was not found in PATH. Please install Python 3.12+ and try again.
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js / npm was not found in PATH. Please install Node.js 20+ and try again.
    pause
    exit /b 1
)

echo [1/3] Applying backend database migrations...
pushd "%ROOT_DIR%backend"
python -m alembic upgrade head
if errorlevel 1 (
    popd
    echo [ERROR] Failed to run Alembic database migrations.
    pause
    exit /b 1
)

echo [2/3] Starting FastAPI Backend on http://127.0.0.1:8000 ...
start "Veriqra AI - Backend API (8000)" cmd /k "python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"
popd

echo [3/3] Starting React Frontend on http://localhost:5173 ...
pushd "%ROOT_DIR%frontend"
if not exist "node_modules" (
    echo Installing frontend npm dependencies...
    call npm install
    if errorlevel 1 (
        popd
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)
start "Veriqra AI - Frontend UI (5173)" cmd /k "npm run dev"
popd

echo.
echo Waiting for servers to initialize...
timeout /t 3 /nobreak >nul
start "" "http://localhost:5173"

echo.
echo Veriqra AI is launching in separate terminal windows:
echo   - Frontend UI : http://localhost:5173
echo   - Backend API : http://127.0.0.1:8000
echo   - API Docs    : http://127.0.0.1:8000/docs
echo.
echo Demo Accounts ^(Password: Password123!^):
echo   - Admin          : sujan@veriqra.ai
echo   - Brand Manager  : manager@veriqra.ai
echo   - Content Creator: creator@veriqra.ai
echo   - Reviewer       : reviewer@veriqra.ai
echo.
echo Close the two server terminal windows to stop the application.
pause
