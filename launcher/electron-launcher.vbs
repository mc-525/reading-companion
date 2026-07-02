' Forest Electron Launcher - Start via Electron (silent)
' This version uses Electron instead of PowerShell/WPF for float+tray+window

Dim shell, psScript
psScript = "C:\Users\30478\.openclaw\workspace\reading-companion\launcher\electron-launcher.ps1"

Set shell = CreateObject("WScript.Shell")
shell.Run "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe -NoProfile -ExecutionPolicy Bypass -File """ & psScript & """", 0, False
Set shell = Nothing
