# Fetches a portable Blender LTS into .tools/ (gitignored) and verifies its checksum.
# No admin rights needed and nothing is installed system-wide. Delete .tools/ to uninstall.
[CmdletBinding()]
param([string]$Version = '4.5.10')

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$root    = Split-Path -Parent $PSScriptRoot
$dest    = Join-Path $root '.tools'
$series  = ($Version -split '\.')[0..1] -join '.'
$name    = "blender-$Version-windows-x64"
$base    = "https://download.blender.org/release/Blender$series"
$target  = Join-Path $dest $name
$exe     = Join-Path $target 'blender.exe'

if (Test-Path $exe) { Write-Host "Blender $Version already present: $exe"; exit 0 }

New-Item -ItemType Directory -Force $dest | Out-Null
$zip = Join-Path $dest "$name.zip"

Write-Host "Fetching checksum list..."
$sums = (Invoke-WebRequest "$base/blender-$Version.sha256" -UseBasicParsing).Content
if ($sums -is [byte[]]) { $sums = [Text.Encoding]::ASCII.GetString($sums) }
$line = ($sums -split "`n") | Where-Object { $_ -match [regex]::Escape("$name.zip") } | Select-Object -First 1
if (-not $line) { throw "No checksum published for $name.zip" }
$expected = ($line.Trim() -split '\s+')[0].ToLower()

Write-Host "Downloading $name.zip..."
Invoke-WebRequest "$base/$name.zip" -OutFile $zip -UseBasicParsing

$actual = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
if ($actual -ne $expected) { Remove-Item $zip -Force; throw "Checksum mismatch: expected $expected, got $actual" }
Write-Host "Checksum OK ($actual)"

Write-Host "Extracting..."
tar -xf $zip -C $dest
if (-not (Test-Path $exe)) { throw "blender.exe not found after extraction" }
Remove-Item $zip -Force
& $exe --version | Select-Object -First 1
Write-Host "Ready: $exe"
