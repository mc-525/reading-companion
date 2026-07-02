# Install to Windows startup folder
# Supports two modes: "powershell" (WPF float+tray) or "electron" (Electron app)
param(
  [ValidateSet("powershell", "electron")]
  [string]$Mode = "powershell"
)

$startupDir = [Environment]::GetFolderPath("Startup")
$oldShortcut = Join-Path $startupDir "Yansi-Personal-OS.lnk"

# Remove old shortcut if exists
if (Test-Path $oldShortcut) {
  Remove-Item $oldShortcut -Force
  Write-Host "Removed old startup shortcut"
}

if ($Mode -eq "electron") {
  # Electron mode: launches the full Electron desktop app
  $vbsPath = "C:\Users\30478\.openclaw\workspace\reading-companion\launcher\electron-launcher.vbs"
  $shortcutPath = Join-Path $startupDir "Forest-Electron.lnk"
  $description = "Forest - Reading Companion (Electron)"
} else {
  # PowerShell mode: lightweight WPF float + tray (no main window until clicked)
  $vbsPath = "C:\Users\30478\.openclaw\workspace\reading-companion\launcher\ys-launcher.vbs"
  $shortcutPath = Join-Path $startupDir "Forest.lnk"
  $description = "Forest - Reading Companion"
}

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = "C:\Windows\System32\wscript.exe"
$shortcut.Arguments = '"' + $vbsPath + '"'
$shortcut.WorkingDirectory = "C:\Users\30478\.openclaw\workspace\reading-companion"
$shortcut.Description = $description
$shortcut.WindowStyle = 7
$shortcut.Save()

Write-Host "OK! Installed to startup folder ($Mode mode)"
Write-Host "Shortcut: $shortcutPath"
Write-Host ""
Write-Host "Next boot will auto-start Forest."
Write-Host "To start now:"
if ($Mode -eq "electron") {
  Write-Host "  .\launcher\electron-launcher.vbs"
} else {
  Write-Host "  .\launcher\ys-launcher.vbs"
}

# Also install to current user Run registry key as a backup
$runKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
$runName = if ($Mode -eq "electron") { "Forest-Electron" } else { "Forest" }
$runCmd = 'wscript.exe "' + $vbsPath + '"'
try {
  Set-ItemProperty -Path $runKey -Name $runName -Value $runCmd -Force
  Write-Host "Also added to registry Run key (fallback)"
} catch {
  Write-Host "Note: Registry Run key could not be set (permission?)"
}
