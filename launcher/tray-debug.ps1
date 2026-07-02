Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$log = 'C:\Users\30478\.openclaw\workspace\reading-companion\launcher\debug.log'
'Step 1: Starting' | Out-File $log

'Step 2: STA = ' + [System.Threading.Thread]::CurrentThread.GetApartmentState() | Out-File $log -Append

try {
    $bmp = New-Object System.Drawing.Bitmap(16,16)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::Purple)
    $g.Dispose()
    $icon = [System.Drawing.Icon]::FromHandle($bmp.GetHicon())
    'Step 3: Icon created' | Out-File $log -Append
} catch {
    'Step 3 ERROR: ' + $_ | Out-File $log -Append
}

try {
    $ni = New-Object System.Windows.Forms.NotifyIcon
    $ni.Icon = $icon
    $ni.Text = 'Yansi Personal OS'
    $ni.Visible = $true
    $ni.BalloonTipTitle = 'Yansi OS'
    $ni.BalloonTipText = 'Tray icon ready'
    $ni.ShowBalloonTip(2000)
    'Step 4: Tray icon visible' | Out-File $log -Append
} catch {
    'Step 4 ERROR: ' + $_ | Out-File $log -Append
}

'Step 5: Entering message loop' | Out-File $log -Append
[System.Windows.Forms.Application]::Run()
