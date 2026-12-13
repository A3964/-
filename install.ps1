$ErrorActionPreference = 'Stop'

$pluginRoot = Join-Path $env:USERPROFILE '.gemini\config\plugins'
$srcRoot = Join-Path $PSScriptRoot 'plugins'
$plugins = @('agy-pixel-neko-composer', 'agy-gemini-boot-intro')

New-Item -ItemType Directory -Force -Path $pluginRoot | Out-Null

foreach ($name in $plugins) {
  $src = Join-Path $srcRoot $name
  $dst = Join-Path $pluginRoot $name
  if (-not (Test-Path $src)) {
    throw "Plugin source not found: $src"
  }
  if (Test-Path $dst) {
    Remove-Item -Recurse -Force $dst
  }
  Copy-Item -Recurse -Force $src $dst
  Write-Host "[OK] Installed $name -> $dst" -ForegroundColor Green
}

Write-Host ""
Write-Host "Installation complete! Restart Antigravity or enable both plugins in the Plugins panel." -ForegroundColor Cyan
