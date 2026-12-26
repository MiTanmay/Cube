# Waits until CUBE is really closed, then ejects his pendrive the safe way. Runs from the computer's temp folder, never from the pendrive.
param([string]$Drive, [string]$Root)
$ErrorActionPreference = 'SilentlyContinue'
Set-Location -LiteralPath $env:TEMP
$letter = $Drive.Substring(0, 1)
function Test-Busy {
    return @(Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and (($_.ExecutablePath -and $_.ExecutablePath.StartsWith($Root + '\', 'OrdinalIgnoreCase')) -or ($_.CommandLine -and $_.CommandLine.IndexOf($Root + '\', [StringComparison]::OrdinalIgnoreCase) -ge 0 -and $_.Name -match '^(?:cmd|powershell|node|llama-server|ffmpeg)\.exe$')) }).Count -gt 0
}
for ($i = 0; $i -lt 240 -and (Test-Busy); $i++) { Start-Sleep -Milliseconds 500 }
Start-Sleep -Seconds 1
$shell = New-Object -ComObject Shell.Application
$out = $false
for ($try = 0; $try -lt 4 -and -not $out; $try++) {
    $item = $shell.NameSpace(17).ParseName("$($letter):\")
    if (-not $item) { $out = $true; break }
    $item.InvokeVerb('Eject')
    for ($i = 0; $i -lt 12 -and -not $out; $i++) { Start-Sleep -Milliseconds 500; $out = -not (New-Object IO.DriveInfo $letter).IsReady }
}
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$n = New-Object Windows.Forms.NotifyIcon
$n.Icon = [Drawing.SystemIcons]::Information; $n.Visible = $true
if ($out) { $n.ShowBalloonTip(6000, 'CUBE', 'You can pull the pendrive out now.', 'Info'); [Media.SystemSounds]::Asterisk.Play() }
else { $n.ShowBalloonTip(9000, 'CUBE', 'Something still uses the pendrive. Close open folders and files from it, then eject it in File Explorer.', 'Warning') }
Start-Sleep -Seconds 9
$n.Dispose()
Remove-Item -LiteralPath $PSCommandPath -Force
