# Turns "start CUBE when the pendrive is plugged in" on or off for this Windows user. No admin rights, nothing hidden:
# the helper lives in %LOCALAPPDATA%\CUBE\auto and shows up in Task Manager under Startup apps as "CUBE auto start".
param([switch]$On, [switch]$Off)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dir  = Join-Path $env:LOCALAPPDATA 'CUBE\auto'
$link = Join-Path ([Environment]::GetFolderPath('Startup')) 'CUBE auto start.lnk'
function Stop-Watch {
    Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains((Join-Path $dir 'watch.ps1')) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}
try {
    if (-not $On -and -not $Off) {
        $is = Test-Path -LiteralPath $link
        Write-Host ''
        if ($is) { Write-Host 'Auto start is ON for this computer.'; $a = Read-Host 'Type OFF to turn it off, or press Enter to refresh it' ; if ($a.Trim() -eq 'off') { $Off = $true } else { $On = $true } }
        else { Write-Host 'CUBE will start by itself when this pendrive is plugged into this computer.'; Write-Host 'Do this only on your own computer.'; $a = Read-Host 'Press Enter to turn it on, or type NO'; if ($a.Trim() -eq 'no') { exit 0 }; $On = $true }
    }
    Stop-Watch
    if ($Off) {
        if (Test-Path -LiteralPath $link) { Remove-Item -LiteralPath $link -Force }
        foreach ($f in 'watch.ps1', 'pair.json', 'hello-morning.wav', 'hello-afternoon.wav', 'hello-evening.wav', 'hello-night.wav') { $x = Join-Path $dir $f; if (Test-Path -LiteralPath $x) { Remove-Item -LiteralPath $x -Force } }
        Write-Host 'Auto start is off.' -ForegroundColor Green; exit 0
    }
    $drive = $root.Substring(0, 2)
    $disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$drive'"
    if (-not $disk -or -not $disk.VolumeSerialNumber) { throw 'The serial number of this pendrive could not be read.' }
    $mark = Join-Path $PSScriptRoot 'pair.txt'
    if (-not (Test-Path -LiteralPath $mark)) { [IO.File]::WriteAllText($mark, [Guid]::NewGuid().ToString('N')) }
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'watch.ps1') -Destination $dir -Force
    foreach ($p in 'morning', 'afternoon', 'evening', 'night') { Copy-Item -LiteralPath (Join-Path $PSScriptRoot "hello\hello-$p.wav") -Destination $dir -Force }
    @{ serial = $disk.VolumeSerialNumber; folder = $root.Substring(2); secret = ([IO.File]::ReadAllText($mark)).Trim() } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $dir 'pair.json') -Encoding ASCII
    $exe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $run = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $dir 'watch.ps1')`""
    $s = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
    $s.TargetPath = $exe; $s.Arguments = $run; $s.WindowStyle = 7; $s.WorkingDirectory = $dir; $s.Description = 'Starts CUBE when your pendrive is plugged in'; $s.Save()
    Start-Process -FilePath $exe -ArgumentList "$run -Skip" -WorkingDirectory $dir -WindowStyle Hidden
    Write-Host 'Auto start is on. Pull the pendrive out safely, plug it in again, and CUBE greets you.' -ForegroundColor Green
} catch { Write-Host "Auto start: $($_.Exception.Message)" -ForegroundColor Red; exit 1 }
