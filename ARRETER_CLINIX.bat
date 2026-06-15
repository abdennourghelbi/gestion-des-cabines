@echo off
title Clinix - Arret du Serveur Medical
color 0C

echo.
echo  =====================================================
echo   CLINIX - Arret propre du Serveur
echo  =====================================================
echo.
echo  Arret des conteneurs en cours...
echo.

cd /d "%~dp0"
docker compose down

echo.
echo  [OK] Tous les services ont ete arretes.
echo  Les donnees patients sont conservees en securite.
echo.
pause
