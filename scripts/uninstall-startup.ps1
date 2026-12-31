$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$name = 'WarRoomBridge'
$task = Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
if (!$task) { return }
if (!$task.Actions[0].Arguments.Contains("$root\scripts\run-hidden.vbs")) { throw 'Task belongs to another installation' }
Disable-ScheduledTask -TaskName $name | Out-Null
$worker = Join-Path $root 'bridge\dist\index.js'
$nodes = Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object {
    $_.CommandLine -and $_.CommandLine.EndsWith('"' + $worker + '"') -and $_.CommandLine.Contains('--env-file=')
}
foreach ($process in $nodes) {
    & taskkill.exe /PID $process.ProcessId /T /F
    if ($LASTEXITCODE -and (Get-Process -Id $process.ProcessId -ErrorAction SilentlyContinue)) { throw 'Could not stop bridge' }
}
Stop-ScheduledTask -TaskName $name
Unregister-ScheduledTask -TaskName $name -Confirm:$false
Write-Output 'WarRoomBridge removed.'
