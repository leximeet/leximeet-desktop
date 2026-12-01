# 仅在一次性 Windows 云机中操纵本次启动的词遇窗口。通过控件唤起操作，不模拟全局键鼠。
param(
    [Parameter(Mandatory)][ValidateSet('old','verify','upgrade','reopen')][string]$Phase,
    [Parameter(Mandatory)][string]$Executable
)
$ErrorActionPreference = 'Stop'
$hosted = $env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_ENVIRONMENT -eq 'github-hosted'
if ((-not $hosted -and $env:LEXIMEET_DISPOSABLE_MACHINE -ne '1') -or
    $env:LEXIMEET_PROFILE -ne 'local' -or $env:LEXIMEET_TEST_SILENT -or
    -not $env:LEXIMEET_DATA_DIR.StartsWith(($env:RUNNER_TEMP + '\leximeet-windows-upgrade-'), [StringComparison]::OrdinalIgnoreCase)) {
    throw '需要一次性 Windows 云机与专用资料目录'
}
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$UI = [System.Windows.Automation.AutomationElement]
$scope = [System.Windows.Automation.TreeScope]
$types = [System.Windows.Automation.ControlType]
$expectedVersion = if ($Phase -eq 'old') { '1.1.0' } else { $env:UPGRADE_PRODUCT_VERSION }
if ([Diagnostics.FileVersionInfo]::GetVersionInfo($Executable).ProductVersion -notmatch ('^' + [regex]::Escape($expectedVersion) + '(\.0)?$')) {
    throw '安装后的程序版本不符'
}
$app = Start-Process -FilePath $Executable -PassThru
$own = [System.Windows.Automation.PropertyCondition]::new($UI::ProcessIdProperty, [int]$app.Id)
$runnerSession = (Get-Process -Id $PID).SessionId
$session = $app.SessionId
$script:stage = 'startup'

function Get-AppWindows {
    $UI::RootElement.FindAll($scope::Children, $own)
}
function Write-State {
    $app.Refresh()
    $windows = @(Get-AppWindows)
    $visible = @($windows | Where-Object { !$_.Current.IsOffscreen })
    $modal = @($windows | Where-Object {
        $pattern = $null
        $_.TryGetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern, [ref]$pattern) -and $pattern.Current.IsModal
    })
    [ordered]@{
        phase = $Phase; stage = $script:stage; interactive = [Environment]::UserInteractive
        runnerSession = $runnerSession; appSession = $session; exited = $app.HasExited
        mainHandle = $app.MainWindowHandle -ne [IntPtr]::Zero; windows = $windows.Count
        visible = $visible.Count; enabled = @($visible | Where-Object { $_.Current.IsEnabled }).Count; modal = $modal.Count
        database = Test-Path (Join-Path $env:LEXIMEET_DATA_DIR 'core\leximeet.sqlite')
        mcp = Test-Path (Join-Path $env:LEXIMEET_DATA_DIR 'mcp\mcp-uds.json')
    } | ConvertTo-Json -Compress | Write-Host
}
# 只查询本程序可见且启用的窗口。名称来自产品公开控件或本次写入的合成句子。
function Wait-Control([string]$name, $type, [int]$seconds = 40) {
    $script:stage = $name
    $nameCondition = [System.Windows.Automation.PropertyCondition]::new($UI::NameProperty, $name)
    $condition = $nameCondition
    if ($type) {
        $typeCondition = [System.Windows.Automation.PropertyCondition]::new($UI::ControlTypeProperty, $type)
        $condition = [System.Windows.Automation.AndCondition]::new($nameCondition, $typeCondition)
    }
    $clock = [Diagnostics.Stopwatch]::StartNew()
    $nextDiagnostic = 25
    do {
        $app.Refresh()
        if ($app.HasExited) { throw "产品提前退出，exit=$($app.ExitCode)" }
        foreach ($window in @(Get-AppWindows)) {
            if (!$window.Current.IsEnabled -or $window.Current.IsOffscreen) { continue }
            try {
                $found = $window.FindFirst($scope::Descendants, $condition)
                if ($found -and $found.Current.IsEnabled) {
                    if ($found.Current.IsOffscreen) {
                        $scroll = $null
                        if ($found.TryGetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern, [ref]$scroll)) { $scroll.ScrollIntoView() }
                    }
                    if (!$found.Current.IsOffscreen) { return $found }
                }
            } catch [System.Windows.Automation.ElementNotAvailableException] { continue }
        }
        if ($clock.Elapsed.TotalSeconds -ge $nextDiagnostic) { Write-State; $nextDiagnostic += 25 }
        Start-Sleep -Milliseconds 450
    } while ($clock.Elapsed.TotalSeconds -lt $seconds)
    throw "可见控件等待超时：$name"
}
function Invoke-Button([string]$name, [int]$seconds = 40) {
    $button = Wait-Control $name $types::Button $seconds
    $button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
}
function Set-Text([string]$name, [string]$value) {
    $edit = Wait-Control $name $types::Edit
    $field = $edit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
    $edit.SetFocus()
    $field.SetValue($value)
    # Chromium 先接收 UIA 请求，再异步更新可访问性树。用同一输入值等待回读。
    $clock = [Diagnostics.Stopwatch]::StartNew()
    do {
        $edit = Wait-Control $name $types::Edit 5
        $current = $edit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value
        if ($current -ceq $value) { return }
        Start-Sleep -Milliseconds 200
    } while ($clock.Elapsed.TotalSeconds -lt 12)
    throw "输入控件未显示合成文本：$name（预期 $($value.Length) 字符，读回 $($current.Length) 字符）"
}
function Read-Encounter([string]$word, [string]$context) {
    # 搜索框驱动真实查询。语境组件按选词高亮拆分文本节点，按去除高亮后的末段核对页面结果。
    Set-Text '搜索遇见记录' $word
    $suffix = $context.Substring($context.IndexOf($word) + $word.Length)
    $clock = [Diagnostics.Stopwatch]::StartNew()
    $script:stage = 'read-encounter'
    $texts = [System.Windows.Automation.PropertyCondition]::new($UI::ControlTypeProperty, $types::Text)
    do {
        foreach ($window in @(Get-AppWindows)) {
            if (!$window.Current.IsEnabled -or $window.Current.IsOffscreen) { continue }
            foreach ($text in $window.FindAll($scope::Descendants, $texts)) {
                if (!$text.Current.IsOffscreen -and $text.Current.Name.EndsWith($suffix.TrimStart(), [StringComparison]::Ordinal)) { return }
            }
        }
        Start-Sleep -Milliseconds 450
    } while ($clock.Elapsed.TotalSeconds -lt 40)
    throw '在遇见记录中未读回合成原句'
}
function Write-Encounter([string]$word, [string]$context) {
    Invoke-Button '记录新的遇见'
    Set-Text '捕获单词' $word
    Set-Text '捕获语境' $context
    Invoke-Button '确认保存遇见'
    Read-Encounter $word $context
}
try {
    Write-State
    if ($Phase -eq 'old') {
        # 正常首次启动邀请的公开按钮；任何未知窗口和系统提示都不操作。
        $null = Wait-Control '进入教学' $types::Button 145
        Invoke-Button '跳过教学'
        Invoke-Button '切换黑暗主题'
        $null = Wait-Control '切换明亮主题' $types::Button
        Invoke-Button '创建单词本'
        Set-Text '单词本名称' $env:OLD_BOOK
        Invoke-Button '创建'
    }
    if ($Phase -ne 'old') { $null = Wait-Control '切换明亮主题' $types::Button 145 }
    Invoke-Button '遇见记录' 145
    if ($Phase -ne 'old') { Read-Encounter $env:OLD_WORD $env:OLD_CONTEXT; Write-Host '读回旧句' }
    if ($Phase -eq 'old') {
        Write-Encounter $env:OLD_WORD $env:OLD_CONTEXT
        Invoke-Button '我的词库'
        Set-Text '搜索单词' $env:OLD_WORD
        Invoke-Button '编辑笔记与归类'
        Set-Text '我的笔记' $env:OLD_NOTE
        $box = Wait-Control ('关联单词本 ' + $env:OLD_BOOK) $types::CheckBox
        $toggle = $box.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern)
        if ($toggle.Current.ToggleState -ne 'On') { $toggle.Toggle() }
        $clock = [Diagnostics.Stopwatch]::StartNew()
        while ($toggle.Current.ToggleState -ne 'On' -and $clock.Elapsed.TotalSeconds -lt 8) { Start-Sleep -Milliseconds 150 }
        if ($toggle.Current.ToggleState -ne 'On') { throw '词卡未选中合成词本' }
        Invoke-Button '保存笔记与归类'
        Invoke-Button '收起编辑'
        $null = Wait-Control $env:OLD_NOTE $types::Text
        Write-Host '旧版界面已回显遇见与保存后的笔记'
    }
    if ($Phase -eq 'upgrade') { Write-Encounter $env:NEW_WORD $env:NEW_CONTEXT; Write-Host '候选界面保存并读回' }
    if ($Phase -eq 'reopen') { Read-Encounter $env:NEW_WORD $env:NEW_CONTEXT; Write-Host '重新打开后读回新旧句' }
    $script:stage = 'normal-close'
    $app.Refresh()
    if (!$app.CloseMainWindow() -or !$app.WaitForExit(45000) -or $app.ExitCode -ne 0) { throw '产品未正常退出，停止验收' }
} catch {
    Write-State
    throw
} finally {
    # 只在失败的收尾阶段回收本次进程。强制退出永远不能满足换包前的正常退出断言。
    if (!$app.HasExited) { & taskkill.exe /PID $app.Id /T /F | Out-Null }
    $app.Dispose()
}
