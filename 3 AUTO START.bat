@echo off
title CUBE auto start
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\autostart.ps1"
pause
