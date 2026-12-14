@echo off
setlocal

rem Site folder = folder where this file lives
set "SITE_DIR=%~dp0"

rem Find the AI project folder without hardcoding non-ASCII names
set "AI_DIR="
for /d %%D in ("%USERPROFILE%\Documents\*") do (
  if exist "%%D\geo-detector\ai-model\runtime\python.exe" set "AI_DIR=%%D\geo-detector\ai-model"
)

set "PY=%AI_DIR%\runtime\python.exe"

rem Node from PATH, otherwise portable copy
set "NODE=node"
where node >nul 2>&1
if errorlevel 1 set "NODE=C:\Program Files\Adobe\Adobe Creative Cloud Experience\libs\node.exe"

if not defined AI_DIR (
  echo [ERROR] AI project not found in Documents
  pause
  exit /b 1
)
if not exist "%SITE_DIR%node_modules\vite\bin\vite.js" (
  echo [ERROR] Vite not found in site folder
  pause
  exit /b 1
)

echo Starting AI server at http://localhost:5000 ...
start "GeoStrach AI" /MIN /D "%AI_DIR%" "%PY%" "%AI_DIR%\server.py"

echo Starting site at http://localhost:5173 ...
start "Aerokontrol Vite" /MIN /D "%SITE_DIR%" "%NODE%" "%SITE_DIR%node_modules\vite\bin\vite.js" --host 0.0.0.0 --port 5173

rem wait ~10 seconds without interactive timeout warnings
ping -n 11 127.0.0.1 >nul

echo Opening browser...
start "" "http://localhost:5173/analysis"

echo.
echo Both servers are running in minimized windows.
echo Close "GeoStrach AI" and "Aerokontrol Vite" windows to stop them.
ping -n 5 127.0.0.1 >nul
