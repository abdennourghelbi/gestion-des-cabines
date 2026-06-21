@echo off
title Installation Clinix - Poste Secretaire

echo =========================================================================
echo       CLINIX - INSTALLATION DU POSTE SECRETAIRE
echo =========================================================================
echo.

set /p MEDECIN_IP="Entrez l'adresse IP reelle du PC Medecin (ex: 192.168.1.50) : "

if "%MEDECIN_IP%"=="" (
    echo [ERREUR] L'adresse IP ne peut pas etre vide.
    pause
    exit /b
)

set "DEST_DIR=C:\Clinix_Secretaire"
if not exist "%DEST_DIR%" mkdir "%DEST_DIR%"

set "SOURCE_DIR=%~dp0frontend\dist\win-unpacked"

if not exist "%SOURCE_DIR%" (
    if exist "%~dp0App" (
        set "SOURCE_DIR=%~dp0App"
    ) else if exist "%~dp0win-unpacked" (
        set "SOURCE_DIR=%~dp0win-unpacked"
    ) else (
        echo [ERREUR] Impossible de trouver le dossier du Build.
        echo Assurez-vous que ce fichier .bat est place a la racine du projet.
        echo.
        pause
        exit /b
    )
)

echo.
echo [1/3] Copie des fichiers en cours...
xcopy "%SOURCE_DIR%\*" "%DEST_DIR%\" /E /I /H /Y >nul

echo [2/3] Generation du fichier config.json...
echo {"SERVER_URL": "http://%MEDECIN_IP%"} > "%DEST_DIR%\config.json"

echo [3/3] Creation du raccourci sur le Bureau...
set "VBS_SCRIPT=%TEMP%\create_clinix_shortcut.vbs"
echo Set oWS = WScript.CreateObject("WScript.Shell") > "%VBS_SCRIPT%"
echo sLinkFile = "%USERPROFILE%\Desktop\Clinix - Secretaire.lnk" >> "%VBS_SCRIPT%"
echo Set oLink = oWS.CreateShortcut(sLinkFile) >> "%VBS_SCRIPT%"
echo oLink.TargetPath = "%DEST_DIR%\Clinix.exe" >> "%VBS_SCRIPT%"
echo oLink.WorkingDirectory = "%DEST_DIR%" >> "%VBS_SCRIPT%"
echo oLink.Description = "Clinix - Interface Secretaire" >> "%VBS_SCRIPT%"
echo oLink.Save >> "%VBS_SCRIPT%"

cscript /nologo "%VBS_SCRIPT%"
del "%VBS_SCRIPT%"

echo.
echo =========================================================================
echo       INSTALLATION TERMINEE AVEC SUCCES !
echo =========================================================================
echo.
echo Le raccourci "Clinix - Secretaire" a ete ajoute sur votre Bureau.
echo.
pause