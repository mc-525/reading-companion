# Forest - Desktop float icon + system tray + server watchdog
# WPF float window for pixel-perfect anti-aliased edges

# ─── Logging ───────────────────────────────────
$LogFile = "C:\Users\30478\.openclaw\workspace\reading-companion\launcher\forest.log"
$logLock = $null
try { $logLock = New-Object System.Object } catch {}
function Write-Log($msg) {
  $ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  $line = "[$ts] $msg"
  try { Add-Content $LogFile $line -Encoding UTF8 -ErrorAction SilentlyContinue } catch {}
  Write-Host $line
}

Write-Log "========== Forest Launcher Starting =========="

# ─── Full paths (critical for boot when PATH not ready) ───
$NodeDir   = "D:\GIT Node"
$NpmCmd     = "$NodeDir\npm.cmd"
$NodeExe    = "$NodeDir\node.exe"
$NetstatExe = "C:\Windows\System32\netstat.exe"
$PowerShellExe = "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe"

# Verify essential paths exist
foreach ($p in @($NpmCmd, $NodeExe, $NetstatExe)) {
  if (-not (Test-Path $p)) {
    Write-Log "FATAL: Missing $p"
  }
}

# Wait a bit for system to settle at boot
$bootWait = 5
if ([System.Environment]::TickCount -lt 120000) {
  Write-Log "Detected fresh boot, waiting ${bootWait}s for system init..."
  Start-Sleep $bootWait
}

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase

# ─── Kill previous instances ─────────────────
$lockFile = "$env:TEMP\forest-float.lock"
$oldLockFile = "$env:TEMP\yansi-tray.lock"
$me = $PID

foreach ($lf in @($lockFile, $oldLockFile)) {
  $prev = $null
  try { if (Test-Path $lf) { $prev = [int](Get-Content $lf -Raw -ErrorAction Stop) } } catch {}
  if ($prev -and $prev -ne $me) {
    Write-Log "Killing previous instance PID=$prev"
    try { Stop-Process -Id $prev -Force -ErrorAction Stop; Start-Sleep 1 } catch {}
  }
  if ($lf -eq $oldLockFile) { Remove-Item $lf -Force -ErrorAction SilentlyContinue }
}
try { Set-Content $lockFile "$me" -ErrorAction Stop } catch {}
Write-Log "Lock file written, PID=$me"

$Url = "http://localhost:3000"

# ─── Server management ───────────────────────
$ProjectDir = "C:\Users\30478\.openclaw\workspace\reading-companion"
$script:serverProc = $null

function Test-ServerHealth {
  try {
    $response = Invoke-WebRequest -Uri "$Url/api/health" -TimeoutSec 3 -UseBasicParsing
    return $response.StatusCode -eq 200
  } catch {
    return $false
  }
}

function Start-Server {
  Write-Log "Starting Next.js server..."

  # Kill any process on port 3000
  $existing = & $NetstatExe -ano | Select-String ':3000 ' | Select-String 'LISTENING'
  if ($existing) {
    $parts = ($existing -split '\s+')
    $ePid = $parts[-1]
    Write-Log "Killing existing server on port 3000, PID=$ePid"
    try { Stop-Process -Id ([int]$ePid) -Force -ErrorAction Stop; Start-Sleep 2 } catch {}
  }

  $hasBuild = Test-Path "$ProjectDir\.next\BUILD_ID"
  $npmArgs = if ($hasBuild) { @("run","start","--","--port","3000") } else { @("run","dev") }
  Write-Log "Mode: $(if ($hasBuild) {'production'} else {'dev'}), args: $npmArgs"

  $pinfo = New-Object System.Diagnostics.ProcessStartInfo
  $pinfo.FileName = $NpmCmd
  $pinfo.Arguments = $npmArgs -join " "
  $pinfo.WorkingDirectory = $ProjectDir
  $pinfo.EnvironmentVariables["HOSTNAME"] = "0.0.0.0"
  $pinfo.EnvironmentVariables["PATH"] = "$NodeDir;" + $pinfo.EnvironmentVariables["PATH"]
  $pinfo.UseShellExecute = $false
  $pinfo.CreateNoWindow = $true
  $pinfo.RedirectStandardOutput = $true
  $pinfo.RedirectStandardError = $true
  $script:serverProc = [System.Diagnostics.Process]::Start($pinfo)

  # Consume stdout/stderr to prevent pipe buffer blocking
  $null = Register-ObjectEvent -InputObject $script:serverProc -EventName OutputDataReceived -Action { } -SupportEvent
  $null = Register-ObjectEvent -InputObject $script:serverProc -EventName ErrorDataReceived -Action { } -SupportEvent
  $script:serverProc.BeginOutputReadLine()
  $script:serverProc.BeginErrorReadLine()

  Write-Log "npm started, PID=$($script:serverProc.Id)"

  # Wait up to 90s for server (longer for boot)
  for ($i = 0; $i -lt 90; $i++) {
    Start-Sleep 1
    if (Test-ServerHealth) {
      Write-Log "Server ready in ${i}s"
      return $true
    }
    # Log progress every 15s
    if ($i % 15 -eq 14) {
      Write-Log "Still waiting for server... (${i}s)"
      # Check if npm process is still alive
      if ($script:serverProc.HasExited) {
        Write-Log "ERROR: npm process exited with code $($script:serverProc.ExitCode)"
        return $false
      }
    }
  }
  Write-Log "Server start timeout after 90s"
  return $false
}

Write-Log "Checking server..."
if (Test-ServerHealth) {
  Write-Log "Server already online"
} else {
  $ok = Start-Server
  if (-not $ok) {
    Write-Log "WARNING: Server failed to start, will retry via watchdog"
  }
}

# ─── Watchdog: auto-restart server if it crashes ──
$watchdog = New-Object System.Windows.Forms.Timer
$watchdog.Interval = 30000
$watchdog.Add_Tick({
  if (-not (Test-ServerHealth)) {
    Write-Log "Watchdog: Server offline, restarting..."
    Start-Server | Out-Null
  }
})
$watchdog.Start()
Write-Log "Watchdog started (30s interval)"

# ─── WPF Float Window ─────────────────────────
$Cream    = "#F5F2EB"
$SageDark = "#5A7A60"
$Sage     = "#9AABA0"
$Border   = "#E0DCD2"
$White08  = "#DDFFFFFF"
$White06  = "#99FFFFFF"
$W        = 56

$xaml = @"
<Window
  xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
  xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
  WindowStyle="None"
  AllowsTransparency="True"
  Background="Transparent"
  Topmost="True"
  ShowInTaskbar="False"
  Width="56" Height="56"
  ResizeMode="NoResize">
  <Grid>
    <!-- Soft radial shadow under the circle -->
    <Ellipse Width="48" Height="48" Margin="0,2,0,0">
      <Ellipse.Fill>
        <RadialGradientBrush>
          <GradientStop Color="#18000000" Offset="0.7"/>
          <GradientStop Color="#00000000" Offset="1"/>
        </RadialGradientBrush>
      </Ellipse.Fill>
    </Ellipse>
    <!-- Outer cream circle with subtle border -->
    <Ellipse Width="50" Height="50" Fill="$Cream" Stroke="$Border" StrokeThickness="1.2"/>
    <!-- Inner sage gradient circle -->
    <Ellipse Width="38" Height="38">
      <Ellipse.Fill>
        <LinearGradientBrush StartPoint="0,0" EndPoint="1,1">
          <GradientStop Color="$SageDark" Offset="0"/>
          <GradientStop Color="$Sage" Offset="1"/>
        </LinearGradientBrush>
      </Ellipse.Fill>
    </Ellipse>
    <!-- Pine tree icon (centered in circle) -->
    <Canvas Width="24" Height="38" Margin="0,2,0,0">
      <Rectangle Fill="$White06" Canvas.Left="10" Canvas.Top="24" Width="4" Height="6" RadiusX="1" RadiusY="1"/>
      <Polygon Fill="$White08" Points="12,10 2,24 22,24"/>
      <Polygon Fill="$White08" Opacity="0.85" Points="12,6 5,18 19,18"/>
      <Polygon Fill="$White08" Points="12,2 8,12 16,12"/>
    </Canvas>
  </Grid>
</Window>
"@

try {
  $reader = New-Object System.Xml.XmlNodeReader ([xml]$xaml)
  $floatWin = [Windows.Markup.XamlReader]::Load($reader)
} catch {
  Write-Log "FATAL: Failed to create float window: $_"
  # Fallback: continue without float window, still show tray
}

$sc = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
$floatWin.Left = $sc.Right - $W - 20
$floatWin.Top = [Math]::Max(100, $sc.Bottom - 360)

# ─── Drag + Click handlers ────────────────────
$script:dragStart = $null

$floatWin.Add_MouseLeftButtonDown({
  $script:dragStart = [System.Windows.Forms.Cursor]::Position
  $floatWin.DragMove()
})

$floatWin.Add_MouseLeftButtonUp({
  if ($script:dragStart) {
    $end = [System.Windows.Forms.Cursor]::Position
    $dx = [Math]::Abs($end.X - $script:dragStart.X)
    $dy = [Math]::Abs($end.Y - $script:dragStart.Y)
    if ($dx -le 3 -and $dy -le 3) {
      Write-Log "Float clicked, opening browser"
      Start-Process $Url
    }
  }
  $script:dragStart = $null
})

$floatWin.Add_MouseEnter({
  $floatWin.Cursor = [System.Windows.Input.Cursors]::Hand
})

try {
  $floatWin.Show()
  Write-Log "Float window shown"
} catch {
  Write-Log "FATAL: Failed to show float window: $_"
}

# ─── Tray icon (16x16 WinForms bitmap) ────────
try {
  $tImg = New-Object System.Drawing.Bitmap 16, 16
  $tG = [System.Drawing.Graphics]::FromImage($tImg)
  $tG.SmoothingMode = 'HighQuality'
  $tG.Clear([System.Drawing.Color]::Fuchsia)

  $sd = [System.Drawing.Color]::FromArgb(255, 90, 122, 96)
  $cr = [System.Drawing.Color]::FromArgb(255, 245, 242, 235)

  $tOuter = New-Object System.Drawing.Drawing2D.GraphicsPath
  $tOuter.AddEllipse(1, 1, 14, 14)
  $tG.FillPath((New-Object System.Drawing.SolidBrush $cr), $tOuter)
  $tG.DrawPath((New-Object System.Drawing.Pen($sd, 1)), $tOuter)
  $tOuter.Dispose()

  $tGreen = New-Object System.Drawing.SolidBrush($sd)
  $tG.FillRectangle($tGreen, 7, 10, 2, 4)
  $tTop = @([System.Drawing.Point]::new(8,4), [System.Drawing.Point]::new(5,9), [System.Drawing.Point]::new(11,9))
  $tMid = @([System.Drawing.Point]::new(8,5), [System.Drawing.Point]::new(5,11), [System.Drawing.Point]::new(11,11))
  $tG.FillPolygon($tGreen, $tTop)
  $tG.FillPolygon($tGreen, $tMid)
  $tGreen.Dispose()
  $tG.Dispose()

  $ni = New-Object System.Windows.Forms.NotifyIcon
  $tIconHandle = $tImg.GetHicon()
  $tIcon = [System.Drawing.Icon]::FromHandle($tIconHandle)
  $ni.Icon = $tIcon
  $ni.Text = "Forest"
  $ni.Visible = $true
  Write-Log "Tray icon created"
} catch {
  Write-Log "FATAL: Failed to create tray icon: $_"
}

$ni.Add_MouseClick({
  if ($_.Button -eq [System.Windows.Forms.MouseButtons]::Left) {
    Start-Process $Url
  }
})

$m = New-Object System.Windows.Forms.ContextMenuStrip

$mo = New-Object System.Windows.Forms.ToolStripMenuItem('Open Forest')
$mo.Add_Click({ Start-Process $Url })
[void]$m.Items.Add($mo)

$mh = New-Object System.Windows.Forms.ToolStripMenuItem('Show/Hide Float')
$mh.Add_Click({
  if ($floatWin.IsVisible) { $floatWin.Hide(); $mh.Text = 'Show Float' }
  else { $floatWin.Show(); $mh.Text = 'Hide Float' }
})
[void]$m.Items.Add($mh)

[void]$m.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))

$mx = New-Object System.Windows.Forms.ToolStripMenuItem('Exit')
$mx.Add_Click({
  Write-Log "Exit requested by user"
  $watchdog.Stop()
  $watchdog.Dispose()
  if ($script:serverProc -and -not $script:serverProc.HasExited) {
    $script:serverProc.Kill()
    $script:serverProc.Dispose()
  }
  $floatWin.Close()
  $ni.Visible = $false
  $tIcon.Dispose()
  [System.Windows.Forms.Application]::Exit()
})
[void]$m.Items.Add($mx)

$ni.ContextMenuStrip = $m

Write-Log "Forest ready | Float+Tray active | Click to open"

# Cleanup on exit
Register-EngineEvent -SourceIdentifier PowerShell.Exiting -Action {
  Write-Log "Forest launcher exiting"
  try { Remove-Item $lockFile -Force -ErrorAction SilentlyContinue } catch {}
}

[System.Windows.Forms.Application]::Run()
