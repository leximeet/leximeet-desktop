# 在实装前后读取状态。始终保留云机的系统防护设置。
param([switch]$RequireRealtime, [string]$AtInstallStart)
$ErrorActionPreference = 'Stop'
$status = Get-MpComputerStatus
if ($null -eq $status.AntivirusEnabled -or $null -eq $status.RealTimeProtectionEnabled) {
    throw '无法读取 Windows 防病毒状态'
}
Write-Host "AntivirusEnabled=$($status.AntivirusEnabled) RealTimeProtectionEnabled=$($status.RealTimeProtectionEnabled)"
if (-not $status.AntivirusEnabled) { throw 'Windows 防病毒服务不可用' }
if ($RequireRealtime -and ($AtInstallStart -ne 'true' -or -not $status.RealTimeProtectionEnabled)) {
    throw '此安装器需要在默认开启实时保护的 Windows x64 云机上完成实装。'
}
if ($env:GITHUB_OUTPUT) {
    "realtime=$($status.RealTimeProtectionEnabled.ToString().ToLowerInvariant())" | Out-File -FilePath $env:GITHUB_OUTPUT -Encoding utf8 -Append
}
