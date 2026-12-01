# 对齐真实用户：打开实时保护，不排除工作区或安装目录。
foreach ($i in 1..6) {
  try { Set-MpPreference -DisableRealtimeMonitoring $false } catch { Write-Warning $_ }
  try { Set-MpPreference -DisableIOAVProtection $false } catch { Write-Warning $_ }
  $status = Get-MpComputerStatus
  Write-Host "attempt=$i RealTimeProtectionEnabled=$($status.RealTimeProtectionEnabled) AntivirusEnabled=$($status.AntivirusEnabled)"
  if ($status.RealTimeProtectionEnabled) { exit 0 }
  Start-Sleep -Seconds 2
}
throw "install-smoke 须在 Defender 实时保护开启时验证安装后启动，不能排除扫描"
