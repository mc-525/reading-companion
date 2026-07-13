# Static export build script
# 1. Temporarily move API routes (incompatible with output: export)
# 2. Set output: export
# 3. Run next build
# 4. Restore API routes and config

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot

Write-Host "=== Static Export Build Start ===" -ForegroundColor Cyan

# Step 1: Backup API directory
$apiPath = Join-Path $root "src\app\api"
$apiBackup = Join-Path $root "src\app\_api_backup"
if (Test-Path $apiPath) {
    Write-Host "Backing up API routes..." -ForegroundColor Yellow
    if (Test-Path $apiBackup) { Remove-Item $apiBackup -Recurse -Force }
    Move-Item $apiPath $apiBackup
    Write-Host "  Moved to src\app\_api_backup" -ForegroundColor Green
}

# Step 2: Modify next.config.ts
$configPath = Join-Path $root "next.config.ts"
$configBackup = Join-Path $root "next.config.ts.bak"
Copy-Item $configPath $configBackup -Force

$configContent = @"
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  images: {
    unoptimized: true,
  },
  experimental: {
    ppr: false,
  },
};

export default nextConfig;
"@
Set-Content -Path $configPath -Value $configContent -Encoding UTF8
Write-Host "Set output: export" -ForegroundColor Green

# Step 3: Build
Write-Host "Running next build..." -ForegroundColor Yellow
$buildResult = & npm.cmd run build 2>&1
$buildExit = $LASTEXITCODE

# Restore regardless of build result
Write-Host "Restoring config..." -ForegroundColor Yellow
Move-Item $configBackup $configPath -Force
if (Test-Path $apiBackup) {
    if (Test-Path $apiPath) { Remove-Item $apiPath -Recurse -Force }
    Move-Item $apiBackup $apiPath
    Write-Host "  API routes restored" -ForegroundColor Green
}

if ($buildExit -ne 0) {
    Write-Host "BUILD FAILED! Error output:" -ForegroundColor Red
    Write-Host $buildResult
    exit 1
}

Write-Host "BUILD SUCCESS!" -ForegroundColor Green
Write-Host $buildResult | Select-Object -Last 20

# Check output directory
$outDir = Join-Path $root "out"
if (Test-Path $outDir) {
    $fileCount = (Get-ChildItem $outDir -Recurse -File).Count
    $size = (Get-ChildItem $outDir -Recurse | Measure-Object -Property Length -Sum).Sum / 1MB
    Write-Host "Output: out/ ($fileCount files, $([math]::Round($size, 1)) MB)" -ForegroundColor Cyan
} else {
    Write-Host "WARNING: out/ directory not found" -ForegroundColor Red
}

Write-Host "=== Build Complete ===" -ForegroundColor Cyan
