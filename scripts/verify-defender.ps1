# 仅读取托管 runner 的状态，供安装与启动证据使用。
$ErrorActionPreference = 'Stop'
$status = Get-MpComputerStatus
if ($null -eq $status.AntivirusEnabled -or $null -eq $status.RealTimeProtectionEnabled) {
    throw '无法读取 Windows 防病毒状态'
}
Write-Host "AntivirusEnabled=$($status.AntivirusEnabled) RealTimeProtectionEnabled=$($status.RealTimeProtectionEnabled)"
if (-not $status.AntivirusEnabled) { throw 'Windows 防病毒服务不可用' }
if ($env:GITHUB_OUTPUT) {
    "realtime=$($status.RealTimeProtectionEnabled.ToString().ToLowerInvariant())" | Out-File -FilePath $env:GITHUB_OUTPUT -Encoding utf8 -Append
}
