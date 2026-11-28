@echo off
echo ==========================================
echo Starting MandiMitra AI with Docker
echo ==========================================
echo.

:: Check if Docker is available
where docker >nul 2>&1
if %errorlevel% neq 0 (
    echo Docker command not found in PATH.
    echo Please ensure Docker Desktop is installed.
    echo.
    echo Common locations:
    echo   - C:\Program Files\Docker\Docker Desktop
    echo   - C:\Program Files\Docker Desktop
    echo.
    echo To add Docker to PATH:
    echo   1. Open Windows Start > Search "env" > "Edit the system environment variables"
    echo   2. Click "Environment Variables"
    echo   3. Under System variables, find Path and edit it
    echo   4. Add the path to Docker Desktop's bin directory
    echo   5. Restart this script
    pause
    exit /b 1
)

echo Docker found!
docker version

echo.
echo ==========================================
echo Starting MandiMitra AI services
echo ==========================================
echo.

:: Navigate to project directory
cd /d "C:\Users\D Ranjith kumar\OneDrive\Desktop\mandimitra-ai 2"

:: Check if .env exists
if not exist .env (
    echo .env file not found.
    echo Creating from .env.example...
    copy .env.example .env
    echo.
    echo Please edit .env with your settings before continuing.
    pause
    exit /b 1
)

:: Build and start containers
echo Building Docker images...
docker compose build

echo.
echo Starting containers...
docker compose up -d

echo.
echo Services started!
echo.
echo - API Server: http://localhost:4000
echo - Web Interface: http://localhost:8080
echo - Health check: curl http://localhost:4000/api/health
echo.
echo To view logs: docker compose logs -f
echo To stop: docker compose down

pause