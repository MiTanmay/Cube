# Turns fast start on or off for this computer.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'cache.ps1')
$flag = Join-Path $fastDir 'on.txt'
try {
    $running = @(Get-CimInstance Win32_Process -Filter "Name='llama-server.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.ExecutablePath -and ($_.ExecutablePath.StartsWith($root, 'OrdinalIgnoreCase') -or $_.ExecutablePath.StartsWith($fastDir, 'OrdinalIgnoreCase')) }).Count
    if ($running) { throw 'Close CUBE first, then run this again.' }
    if (Test-Path -LiteralPath $flag) {
        Write-Host 'Fast start is ON for this computer.'
        $a = Read-Host 'Type OFF to turn it off and delete the copies, or press Enter to check them'
        if ($a.Trim() -eq 'off') { Remove-Item -LiteralPath $fastDir -Recurse -Force; Write-Host 'Fast start is off. The copies are deleted.' -ForegroundColor Green; exit 0 }
    } else {
        $size = 0; foreach ($f in (Get-FastFiles $root)) { $size += $f.Length }
        Write-Host ("Fast start keeps a copy of CUBE's big files ({0:N1} GB) on this computer, so he starts in seconds." -f ($size / 1e9))
        Write-Host 'The pendrive is still needed to start him. Do this only on your own computer.'
        $a = Read-Host 'Press Enter to turn it on, or type NO'
        if ($a.Trim() -eq 'no') { exit 0 }
    }
    New-Item -ItemType Directory -Force -Path $fastDir | Out-Null
    if (-not (Sync-Fast $root)) { throw 'The copies are not complete, so CUBE keeps starting from the pendrive.' }
    Set-Content -LiteralPath $flag -Value 'on' -Encoding ASCII
    # The auto start helper has to know the new place too
    if (Test-Path -LiteralPath (Join-Path ([Environment]::GetFolderPath('Startup')) 'CUBE auto start.lnk')) { & (Join-Path $PSScriptRoot 'autostart.ps1') -On }
    Write-Host 'Fast start is on.' -ForegroundColor Green
} catch { Write-Host "Fast start: $($_.Exception.Message)" -ForegroundColor Red; exit 1 }
