@echo off
chcp 65001 >nul
echo.
echo    🌲 林间随笔 正在启动...
echo.
start "" /min powershell -NoProfile -ExecutionPolicy Bypass -File "C:\Users\30478\.openclaw\workspace\reading-companion\launcher\tray-launcher.ps1"
echo    浮标已就绪 | 网页: http://localhost:3000
echo.
echo    点击桌面松树浮标 → 随手记
echo    双击系统托盘图标 → 打开网页
echo.
pause
