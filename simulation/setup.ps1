# Simulation setup script — run once before first launch
# Usage: .\setup.ps1

Set-Location $PSScriptRoot

Write-Host "`n=== Installing npm dependencies ===" -ForegroundColor Cyan
npm install

Write-Host "`n=== Installing Playwright browser (Chromium) ===" -ForegroundColor Cyan
npx playwright install chromium

Write-Host "`n=== Copying .env ===" -ForegroundColor Cyan
if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "Created .env from .env.example — add your ANTHROPIC_API_KEY!" -ForegroundColor Yellow
} else {
    Write-Host ".env already exists, skipping"
}

Write-Host "`n=== Done! ===" -ForegroundColor Green
Write-Host @"

Next steps:
  1. Edit simulation\.env — set ANTHROPIC_API_KEY
  2. Start local stack:   docker-compose up -d
  3. Start frontend:      cd ..\frontend && npm run dev
  4. Run happy path:      npm run happy-path
  5. Run dispute:         npm run dispute
  6. Run fraud:           npm run fraud
"@
