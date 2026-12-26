@echo off
title CUBE setup
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\setup.ps1"
pause
