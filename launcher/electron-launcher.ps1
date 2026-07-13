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

# ── Smart single-instance check ──
# Check if electron is already running with the reading-companion
$existing = Get-Process -Name "electron" -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "*reading-companion*" }
if ($existing) {
  $runtime = ((Get-Date) - $existing.StartTime).TotalSeconds
  if ($runtime -gt 10) {
    Write-Log "Forest already running (PID=$($existing.Id), uptime=$([math]::Round($runtime))s), exiting"
    Exit 0
  }
  Write-Log "Recent instance detected (PID=$($existing.Id), ${runtime}s), waiting..."
  Start-Sleep 5
  $existing = Get-Process -Name "electron" -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "*reading-companion*" }
  if ($existing -and ((Get-Date) - $existing.StartTime).TotalSeconds -gt 15) {
    Write-Log "Instance stabilized, exiting"
    Exit 0
  }
}

# ── Lock file ──
$lockFile = "$env:TEMP\forest-electron.lock"
$me = $PID

if (Test-Path $lockFile) {
  try {
    $prev = [int](Get-Content $lockFile -Raw -ErrorAction Stop)
    if ($prev -and $prev -ne $me) {
      $prevProc = Get-Process -Id $prev -ErrorAction SilentlyContinue
      if ($prevProc) {
        $prevAge = ((Get-Date) - $prevProc.StartTime).TotalSeconds
        if ($prevAge -lt 120) {
          Write-Log "Another launcher active (PID=$prev, ${prevAge}s), exiting"
          Exit 0
        }
      }
      Write-Log "Stale lock from PID=$prev, taking over"
    }
  } catch {}
}
try { Set-Content $lockFile "$me" -ErrorAction Stop } catch {}

# ── Boot delay ──
if ([System.Environment]::TickCount -lt 120000) {
  Write-Log "Fresh boot detected, waiting 8s for system init..."
  Start-Sleep 8
}

# ── Clean stale port 3000 ──
& "C:\Windows\System32\netstat.exe" -ano | Select-String ':3000 ' | Select-String 'LISTENING' | ForEach-Object {
  $parts = ($_ -split '\s+')
  $ePid = $parts[-1]
  $eProc = Get-Process -Id ([int]$ePid) -ErrorAction SilentlyContinue
  if ($eProc -and $eProc.ProcessName -ne "electron") {
    Write-Log "Cleaning stale port 3000, PID=$ePid ($($eProc.ProcessName))"
    try { Stop-Process -Id ([int]$ePid) -Force -ErrorAction Stop } catch {}
  }
}

# ── Launch Electron ──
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
