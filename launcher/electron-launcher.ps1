# Forest Electron Launcher - Start app via Electron desktop
# Directly launches Electron (bypasses npm overhead)

$LogFile = "C:\Users\30478\.openclaw\workspace\reading-companion\launcher\electron-forest.log"
function Write-Log($msg) {
  $ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  $line = "[$ts] $msg"
  try { Add-Content $LogFile $line -Encoding UTF8 -ErrorAction SilentlyContinue } catch {}
  Write-Host $line
}

Write-Log "========== Forest Electron Launcher Starting =========="

$NodeDir = "D:\GIT Node"
$NodeExe = "$NodeDir\node.exe"
$ProjectDir = "C:\Users\30478\.openclaw\workspace\reading-companion"

# Verify paths
if (-not (Test-Path $NodeExe)) {
  Write-Log "FATAL: node.exe not found at $NodeExe"
  Exit 1
}

$electronCli = "$ProjectDir\node_modules\electron\cli.js"
if (-not (Test-Path $electronCli)) {
  Write-Log "FATAL: electron cli not found at $electronCli"
  Exit 1
}

# Kill previous instances
$lockFile = "$env:TEMP\forest-electron.lock"
$me = $PID
$prev = $null
try { if (Test-Path $lockFile) { $prev = [int](Get-Content $lockFile -Raw -ErrorAction Stop) } } catch {}
if ($prev -and $prev -ne $me) {
  Write-Log "Killing previous instance PID=$prev"
  try { Stop-Process -Id $prev -Force -ErrorAction Stop; Start-Sleep 1 } catch {}
}
try { Set-Content $lockFile "$me" -ErrorAction Stop } catch {}

# Boot delay if needed
if ([System.Environment]::TickCount -lt 120000) {
  Write-Log "Fresh boot detected, waiting 8s for system init..."
  Start-Sleep 8
}

# Kill any process on port 3000 (stale from previous session)
& "C:\Windows\System32\netstat.exe" -ano | Select-String ':3000 ' | Select-String 'LISTENING' | ForEach-Object {
  $parts = ($_ -split '\s+')
  $ePid = $parts[-1]
  Write-Log "Killing stale server on port 3000, PID=$ePid"
  try { Stop-Process -Id ([int]$ePid) -Force -ErrorAction Stop } catch {}
}

# Launch Electron directly with node.exe (no shell/npm overhead)
Write-Log "Launching: $NodeExe $electronCli $ProjectDir"
$pinfo = New-Object System.Diagnostics.ProcessStartInfo
$pinfo.FileName = $NodeExe
$pinfo.Arguments = """$electronCli"" ."
$pinfo.WorkingDirectory = $ProjectDir
$pinfo.EnvironmentVariables["PATH"] = "$NodeDir;" + $pinfo.EnvironmentVariables["PATH"]
$pinfo.UseShellExecute = $false
$pinfo.CreateNoWindow = $true
$pinfo.RedirectStandardOutput = $true
$pinfo.RedirectStandardError = $true

$proc = [System.Diagnostics.Process]::Start($pinfo)

# Consume output to prevent pipe buffer blocking
$null = Register-ObjectEvent -InputObject $proc -EventName OutputDataReceived -Action { } -SupportEvent
$null = Register-ObjectEvent -InputObject $proc -EventName ErrorDataReceived -Action { } -SupportEvent
$proc.BeginOutputReadLine()
$proc.BeginErrorReadLine()

Write-Log "Electron process started, PID=$($proc.Id)"

# Wait for process to exit
$proc.WaitForExit()
Write-Log "Electron exited with code $($proc.ExitCode)"

# Cleanup
try { Remove-Item $lockFile -Force -ErrorAction SilentlyContinue } catch {}
