# JARVIS Standalone Launcher for Windows (PowerShell)
$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot

$Host.UI.RawUI.WindowTitle = "JARVIS Standalone Server"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "[JARVIS] Node.js was not found on this PC." -ForegroundColor Yellow
  Write-Host "Install Node.js 22 LTS from https://nodejs.org/ and run this script again."
  Read-Host "Press Enter to exit"
  exit 1
}

if (-not (Test-Path ".env") -and (Test-Path ".env.example")) {
  Copy-Item ".env.example" ".env"
  Write-Host "[JARVIS] Created .env from .env.example." -ForegroundColor Cyan
  Write-Host "[JARVIS] Edit .env to add your GEMINI_API_KEY."
}

if (-not (Test-Path "node_modules")) {
  Write-Host "[JARVIS] Installing dependencies for first run..." -ForegroundColor Cyan
  npm install
  if ($LASTEXITCODE -ne 0) {
    Write-Host "[JARVIS] npm install failed." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
  }
}

if (-not (Test-Path "dist\index.html")) {
  Write-Host "[JARVIS] Building production bundle..." -ForegroundColor Cyan
  npm run build
  if ($LASTEXITCODE -ne 0) {
    Write-Host "[JARVIS] Build failed." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
  }
}

if (-not $env:PORT) { $env:PORT = "3000" }
if (-not $env:HOST) { $env:HOST = "127.0.0.1" }
$env:NODE_ENV = "production"

Write-Host "[JARVIS] Starting JARVIS independently on http://localhost:$($env:PORT) ..." -ForegroundColor Green
Start-Job -ScriptBlock {
  param($url)
  Start-Sleep -Seconds 2
  Start-Process $url
} -ArgumentList "http://localhost:$($env:PORT)" | Out-Null

$tsxBin = Join-Path $PSScriptRoot "node_modules\.bin\tsx.cmd"
if (Test-Path $tsxBin) {
  & $tsxBin server.ts
} else {
  node server.ts
}
