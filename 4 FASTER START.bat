@echo off
title CUBE fast start
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\faster.ps1"
pause
