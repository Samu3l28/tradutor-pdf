@echo off
chcp 65001 >nul
title Tradutor de PDF
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nao foi encontrado. Instale em https://nodejs.org e tente de novo.
  pause
  exit /b 1
)
node server.js --open
pause
