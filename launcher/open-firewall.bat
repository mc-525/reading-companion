@echo off
:: 研思防火墙放行脚本 - 右键以管理员身份运行
netsh advfirewall firewall add rule name="Yansi Personal OS" dir=in protocol=tcp localport=3000 action=allow
if %errorlevel% equ 0 (
    echo OK! 防火墙已放行端口 3000
    echo 现在手机/平板可以访问 http://10.136.83.64:3000
) else (
    echo 请右键本文件 -> 以管理员身份运行
)
pause
