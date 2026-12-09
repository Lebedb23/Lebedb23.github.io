$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
. c:\Users\Користувач\Documents\Universe\scripts\tools.ps1
$git = Find-Tool git

Write-Host "Syncing latest NL prices..." -ForegroundColor Cyan
python -X utf8 sync_prices.py
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$dirty = & $git status --porcelain data/builds.json
if ($dirty) {
    & $git add data/builds.json
    & $git -c user.name="Universe" -c user.email="lebkoding2@gmail.com" commit -m "Update live NL prices"
}

Write-Host "Pushing to GitHub..." -ForegroundColor Cyan
& $git push -u origin main
if ($LASTEXITCODE -eq 0) {
    Write-Host "`nDone! Site URL: https://lebedb23.github.io/universe-pc/" -ForegroundColor Green
}
