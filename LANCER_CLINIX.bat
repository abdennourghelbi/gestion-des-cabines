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

REM 1. Vérifier si l'icône existe (elle a été générée via Python)
if not exist "logo.ico" (
    echo  [ATTENTION] Fichier logo.ico manquant, le raccourci n'aura pas d'icone personnalisee.
)

REM 2. Créer automatiquement un raccourci sur le Bureau pointant vers le VBScript INVISIBLE
set "SHORTCUT_PATH=%USERPROFILE%\Desktop\Clinix.lnk"
if not exist "%SHORTCUT_PATH%" (
    echo  [UX] Creation du raccourci sur le Bureau...
    powershell -Command "$WshShell = New-Object -comObject WScript.Shell; $Shortcut = $WshShell.CreateShortcut('%SHORTCUT_PATH%'); $Shortcut.TargetPath = 'wscript.exe'; $Shortcut.Arguments = '\"%~dp0Démarrer_Clinix.vbs\"'; $Shortcut.WorkingDirectory = '%~dp0'; $Shortcut.IconLocation = '%~dp0logo.ico'; $Shortcut.Description = 'Lancer Clinix'; $Shortcut.Save()"
)

REM 3. Ouvrir l'application en mode fenêtré (App Mode) sans barre d'adresse
echo  [UX] Ouverture de Clinix en mode application...
timeout /t 3 /nobreak >nul

REM Essayer d'ouvrir avec Chrome en mode App
start chrome --app=http://localhost
if %errorlevel% neq 0 (
    REM Si Chrome n'est pas trouvé, essayer avec Edge
    start msedge --app=http://localhost
    if %errorlevel% neq 0 (
        REM Si aucun des deux n'est trouvé, ouvrir dans le navigateur par défaut classique
        start http://localhost
    )
)

pause
