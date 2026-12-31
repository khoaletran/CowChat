$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
foreach ($file in 'server/dist/index.js','bridge/dist/index.js','bridge/.env','scripts/run-hidden.vbs') {
    if (!(Test-Path -LiteralPath (Join-Path $root $file) -PathType Leaf)) { throw "Missing $file" }
}
$node = (Get-Command node.exe).Source
Push-Location $root
try {
    & $node --env-file=bridge/.env -e "const e=process.env; if (!e.BRIDGE_SECRET || !e.RELAY_URL?.startsWith('wss://') || e.RELAY_URL.includes('<')) process.exit(1)"
    if ($LASTEXITCODE) { throw 'Check RELAY_URL and BRIDGE_SECRET in bridge/.env' }
} finally { Pop-Location }
$name = 'WarRoomBridge'
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
if (Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue) {
    throw 'WarRoomBridge already exists. Uninstall it before reinstalling.'
}
$argsLine = '//B //NoLogo "{0}\scripts\run-hidden.vbs" "{1}" "{0}"' -f $root,$node
$action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\wscript.exe" -Argument $argsLine -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Principal $principal | Out-Null
Start-ScheduledTask -TaskName $name
Start-Sleep -Seconds 4
if ((Get-ScheduledTask -TaskName $name).State -ne 'Running') { throw 'Task not running. Check Task Scheduler and data/bridge.log.' }
Write-Output 'WarRoomBridge Running. Check data/bridge.log for Connected.'
