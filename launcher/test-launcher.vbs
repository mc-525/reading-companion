' Test launcher
Dim shell, psScript
psScript = "C:\Users\30478\.openclaw\workspace\reading-companion\launcher\tray-debug.ps1"

Set shell = CreateObject("WScript.Shell")
shell.Run "powershell -NoProfile -ExecutionPolicy Bypass -File """ & psScript & """", 0, False
Set shell = Nothing
