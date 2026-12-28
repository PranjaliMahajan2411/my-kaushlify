# Kaushlify one-click local launcher (FastAPI :8000 + Vite :5173)
$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot

# Ensure newly installed Node.js is on PATH for this session
if (Test-Path "C:\Program Files\nodejs") {
    $env:PATH = "C:\Program Files\nodejs;$env:PATH"
}

$VenvPython = Join-Path $Root "backend\.venv\Scripts\python.exe"
if (-not (Test-Path $VenvPython)) {
    Write-Error "Backend virtualenv not found at $VenvPython. See README.md for setup."
    exit 1
}

Write-Host "Starting Kaushlify FastAPI backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$Root'; & '$VenvPython' -m uvicorn main:app --app-dir backend --reload --reload-dir backend --host 127.0.0.1 --port 8000"
)

Write-Host "Starting Kaushlify React frontend on http://localhost:5173 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "`$env:PATH = 'C:\Program Files\nodejs;' + `$env:PATH; Set-Location '$Root\frontend'; npm run dev"
)

Start-Sleep -Seconds 3
Write-Host "Kaushlify is starting! Open http://localhost:5173 in your browser." -ForegroundColor Yellow
Write-Host "API Docs: http://127.0.0.1:8000/docs" -ForegroundColor Gray
Write-Host "Blindness Audit: http://127.0.0.1:8000/audit/blindness" -ForegroundColor Gray
