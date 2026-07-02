' Reading and Live Personal OS - Silent system tray launcher
' Double-click to start tray icon in background

Dim shell, psScript
psScript = "C:\Users\30478\.openclaw\workspace\reading-companion\launcher\tray-launcher.ps1"

Set shell = CreateObject("WScript.Shell")
shell.Run "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe -NoProfile -ExecutionPolicy Bypass -File """ & psScript & """", 0, False
Set shell = Nothing

