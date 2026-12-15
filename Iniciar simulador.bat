@echo off
title Simulador SAP S/4HANA - sandbox ficticio
cd /d "%~dp0"
set "NODE=node"
if exist "%~dp0node\node.exe" set "NODE=%~dp0node\node.exe"
echo.
echo   Simulador SAP S/4HANA (MM + EWM) - DATOS FICTICIOS de practica
echo   No cierre esta ventana mientras usa el simulador.
echo   Si el navegador muestra un error, espere unos segundos y recargue.
echo.
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:5180"
"%NODE%" server\server.js
echo.
echo   El simulador se detuvo. Si ve un error arriba, envielo a quien le paso el paquete.
pause
