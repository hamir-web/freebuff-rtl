@echo off
rem Freebuff Persian RTL - Windows installer
rem Developer : Hadi Mirdamadi | Date : 2026-12-30 | Version : 1.0.0 | Website : hamirweb.ir
cd /d "%~dp0"
if not exist "%~dp0scripts\install.mjs" (
  echo Please extract the whole zip to a folder first, then run install.cmd from there.
  pause
  exit /b 1
)
echo Closing Freebuff...
taskkill /IM Freebuff.exe /F >nul 2>&1
timeout /t 1 /nobreak >nul
node scripts\install.mjs install
if errorlevel 1 (
  echo.
  echo Installation failed. Make sure Node.js 18 or newer is installed.
  pause
  exit /b 1
)
echo Starting Freebuff...
start "" "%LOCALAPPDATA%\Programs\@codebufffreebuff-desktop\Freebuff.exe"
