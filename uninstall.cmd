@echo off
setlocal
cd /d "%~dp0"
taskkill /IM Freebuff.exe /F >nul 2>&1
timeout /t 1 /nobreak >nul
node scripts\install.mjs restore
if errorlevel 1 (
  echo Restore failed.
  pause
  exit /b 1
)
echo Freebuff Persian RTL removed. Restart Freebuff.
