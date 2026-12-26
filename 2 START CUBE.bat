@echo off
title CUBE
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\launch.ps1"
if errorlevel 1 pause
