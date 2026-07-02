@echo off
chcp 65001 >nul
cd /d "C:\Users\30478\.openclaw\workspace\reading-companion"

:: Use full path to npm (Node on D: drive)
set "PATH=D:\GIT Node;%PATH%"
set "NPM=D:\GIT Node\npm.cmd"

:: Check if build exists
if not exist ".next\BUILD_ID" (
    echo [%date% %time%] First time: building production...
    call "%NPM%" run build
    if %errorlevel% neq 0 (
        echo [%date% %time%] Build failed! Falling back to dev mode.
    )
)

echo [%date% %time%] Starting Forest (production mode)
:: HOSTNAME=0.0.0.0 makes Next.js bind to all network interfaces
start "" /B cmd /c "set HOSTNAME=0.0.0.0 && set PATH=D:\GIT Node;%PATH% && "%NPM%" run start -- --port 3000"
