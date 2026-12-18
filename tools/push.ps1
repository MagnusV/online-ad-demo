# Omaniku push: ehitus, süntaksikontroll, commit, push.   .\tools\push.ps1 "sõnum"
# kontroll.mjs jääb AI-abiliste harule antigravity, siin seda ei kasutata.
param([string]$Sonum = "Palliralli muudatus")
Set-Location (Split-Path $PSScriptRoot -Parent)
node tools/build.mjs; if ($LASTEXITCODE -ne 0) { Write-Host "Ehitus ebaõnnestus" -ForegroundColor Red; exit 1 }
foreach ($f in (git ls-files -m -o --exclude-standard -- '*.js' '*.mjs')) {
  node --check $f 2>$null; if ($LASTEXITCODE -ne 0) { Write-Host "Süntaksiviga: $f" -ForegroundColor Red; exit 1 }
}
$haru = git branch --show-current
Write-Host "Haru: $haru"
git add -A -- . ':!_blender'
git status --short
$ok = Read-Host "Commit ja push harusse ${haru} (j/e)"
if ($ok -ne 'j') { Write-Host "Katkestatud"; exit 0 }
git commit -m $Sonum
git push -u origin HEAD
