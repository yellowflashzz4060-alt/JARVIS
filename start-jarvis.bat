@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

title JARVIS Standalone Server

where node >nul 2>nul
if errorlevel 1 (
  echo [JARVIS] Node.js was not found on this PC.
  echo Install Node.js 22 LTS from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)

if not exist ".env" (
  if exist ".env.example" (
    copy /y ".env.example" ".env" >nul
    echo [JARVIS] Created .env from .env.example.
    echo [JARVIS] Open .env in Notepad to add your GEMINI_API_KEY.
  )
)

if not exist "node_modules" (
  echo [JARVIS] Installing dependencies for first run...
  call npm install
  if errorlevel 1 (
    echo [JARVIS] npm install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

if not exist "dist\index.html" (
  echo [JARVIS] Building production bundle...
  call npm run build
  if errorlevel 1 (
    echo [JARVIS] Build failed.
    pause
    exit /b 1
  )
)

if "%PORT%"=="" set "PORT=3000"
if "%HOST%"=="" set "HOST=127.0.0.1"
set "NODE_ENV=production"

echo [JARVIS] Starting JARVIS independently on http://localhost:%PORT% ...
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:%PORT%"

if exist "node_modules\.bin\tsx.cmd" (
  call "node_modules\.bin\tsx.cmd" server.ts
) else (
  node server.ts
)

if errorlevel 1 (
  echo [JARVIS] Server exited with an error.
  pause
)
endlocal
