# Test Chinese
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$b = New-Object System.Drawing.Bitmap 16, 16
$g = [System.Drawing.Graphics]::FromImage($b)
$g.SmoothingMode = 'HighQuality'
$f = New-Object System.Drawing.Font 'Microsoft YaHei', 9, 0, 3, 1
$tb = New-Object System.Drawing.SolidBrush [System.Drawing.Color]::White
$sf = New-Object System.Drawing.StringFormat
$sf.Alignment = 'Center'
$sf.LineAlignment = 'Center'
$r = New-Object System.Drawing.RectangleF 0, 0, 16, 16
$g.DrawString('雅', $f, $tb, $r, $sf)
$f.Dispose(); $tb.Dispose(); $sf.Dispose(); $g.Dispose()
Write-Host ('OK: ' + $b.Width)
