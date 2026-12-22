@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Pasang Node.js LTS dari https://nodejs.org/ lalu jalankan lagi.
  pause
  exit /b 1
)
node start.cjs
if errorlevel 1 pause
