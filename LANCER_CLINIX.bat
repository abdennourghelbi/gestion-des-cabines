@echo off
title Clinix - Lancement du Serveur Medical
color 0A

echo.
echo  =====================================================
echo   CLINIX - Cabinet Medical - Demarrage du Serveur
echo  =====================================================
echo.

REM Check if Docker is running
docker info >nul 2>&1
if %errorlevel% neq 0 (
    echo  [ERREUR] Docker Desktop n'est pas lance !
    echo  Veuillez demarrer Docker Desktop et reessayer.
    echo.
    pause
    exit /b 1
)

echo  [OK] Docker est actif.
echo.
echo  Demarrage de tous les services (base de donnees, backend, frontend)...
echo  Patientez 30 a 60 secondes au premier lancement...
echo.

cd /d "%~dp0"
docker compose up -d --build

if %errorlevel% neq 0 (
    echo.
    echo  [ERREUR] Le demarrage a echoue. Consultez les logs :
    echo  docker compose logs
    pause
    exit /b 1
)

echo.
echo  =====================================================
echo   Serveur CLINIX demarre avec succes !
echo  =====================================================
echo.

REM Get local IP address for LAN access
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4" ^| findstr /v "127.0.0.1"') do (
    set LAN_IP=%%a
    goto :found
)
:found
set LAN_IP=%LAN_IP: =%

echo  Acces depuis ce PC (Medecin)   : http://localhost
echo  Acces depuis la Secretaire      : http://%LAN_IP%
echo.
echo  Pour arreter le serveur, double-cliquer sur : ARRETER_CLINIX.bat
echo.

REM Open the browser automatically on the doctor's PC
timeout /t 3 /nobreak >nul
start http://localhost

pause
