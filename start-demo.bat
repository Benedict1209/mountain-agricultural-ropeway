@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Mountain Agricultural Goods Ropeway - Local Demo

rem ==========================================================================
rem  Mountain Agricultural Goods Ropeway - offline one-click demo launcher
rem  Serves the production build (dist\) on 127.0.0.1 and opens Edge (or the
rem  default browser). No internet connection is needed once dist\ exists.
rem  Override the port with:  set ROPEWAY_PORT=4180  before running this file.
rem ==========================================================================

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found on PATH. Install Node.js 20 or newer and try again.
  pause
  exit /b 1
)

if not exist "dist\index.html" (
  echo Production build not found. Building locally from installed packages...
  if not exist "node_modules" (
    echo [ERROR] node_modules is missing. Run "npm ci" once with internet available,
    echo         then run "npm run build" and start-demo.bat again.
    pause
    exit /b 1
  )
  call npm run build
  if errorlevel 1 (
    echo [ERROR] Build failed. Run "npm run build" in a terminal to see the details.
    pause
    exit /b 1
  )
)

if "%ROPEWAY_PORT%"=="" (set "PORT=4173") else (set "PORT=%ROPEWAY_PORT%")

echo Starting local demo server at http://127.0.0.1:%PORT%/ ...
start "Ropeway demo server" /min cmd /c "npx vite preview --host 127.0.0.1 --port %PORT% --strictPort"

rem Wait until the preview server answers (up to about 12 seconds).
powershell -NoProfile -ExecutionPolicy Bypass -Command "$u='http://127.0.0.1:%PORT%/'; for($i=0;$i -lt 48;$i++){ try { $r=Invoke-WebRequest -Uri $u -UseBasicParsing -TimeoutSec 1; if($r.StatusCode -eq 200){ exit 0 } } catch {}; Start-Sleep -Milliseconds 250 }; exit 1"
if errorlevel 1 (
  echo.
  echo [ERROR] The preview server did not answer on port %PORT%.
  echo         The port may already be in use. Close the other program, or run:
  echo             set ROPEWAY_PORT=4180
  echo             start-demo.bat
  pause
  exit /b 1
)

set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if exist "%EDGE%" (
  start "" "%EDGE%" "http://127.0.0.1:%PORT%/"
) else (
  start "" "http://127.0.0.1:%PORT%/"
)

echo.
echo Demo running at http://127.0.0.1:%PORT%/
echo Keep this window closed; the server runs in the minimised "Ropeway demo server" window.
echo Close that minimised window to stop the server after the presentation.
exit /b 0
