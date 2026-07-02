# 研思防火墙放行 - 直接以管理员权限运行
$ruleName = "Yansi Personal OS"
$port = 3000

# 检查是否已有规则
$existing = netsh advfirewall firewall show rule name="$ruleName" dir=in 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Host "防火墙规则已存在，跳过。"
} else {
    # 用管理员权限执行
    $cmd = "netsh advfirewall firewall add rule name='$ruleName' dir=in protocol=tcp localport=$port action=allow"
    Start-Process cmd -ArgumentList "/c $cmd" -Verb RunAs -Wait
    Write-Host "防火墙规则已添加，端口 $port 已放行。"
    Write-Host "手机/平板同一WiFi下访问: http://10.136.83.64:$port"
}

pause
