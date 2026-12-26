# CUBE auto start. Sits quietly on this computer and starts CUBE when your own pendrive is plugged in.
# It only knows one pendrive, by its serial number and a secret written by autostart.ps1. Any other drive is ignored.
param([switch]$Skip, [switch]$Load)
$ErrorActionPreference = 'SilentlyContinue'
$here = $PSScriptRoot

function Get-Letters { return (([IO.DriveInfo]::GetDrives() | Where-Object { $_.DriveType -ne 'Removable' -or $_.IsReady } | ForEach-Object { $_.Name.Substring(0, 2) }) -join ' ') }
function Get-Volume2([string]$serial) { return @(Get-CimInstance Win32_LogicalDisk -Filter "VolumeSerialNumber='$serial'" | ForEach-Object { $_.DeviceID }) }
# Where CUBE is right now, or an empty text
function Find-Cube($pair) {
    foreach ($d in (Get-Volume2 $pair.serial)) {
        $root = $d + $pair.folder
        $mark = Join-Path $root 'app\pair.txt'
        if ((Test-Path -LiteralPath (Join-Path $root '2 START CUBE.bat')) -and (Test-Path -LiteralPath $mark) -and ([IO.File]::ReadAllText($mark)).Trim() -eq $pair.secret) { return $root }
    }
    return ''
}
function Get-Ours([string]$root) {
    $prof = Join-Path $env:LOCALAPPDATA 'CUBE\window'
    return @(Get-CimInstance Win32_Process -Filter "Name='llama-server.exe' OR Name='node.exe' OR Name='msedge.exe' OR Name='chrome.exe'" |
        Where-Object { ($_.ExecutablePath -and ($_.ExecutablePath.StartsWith($root + '\', 'OrdinalIgnoreCase') -or $_.ExecutablePath.StartsWith((Join-Path $env:LOCALAPPDATA 'CUBE\fast\'), 'OrdinalIgnoreCase'))) -or ($_.CommandLine -and $_.CommandLine.Contains($prof)) })
}
function Test-Running([string]$root) { return @(Get-Ours $root | Where-Object { $_.Name -eq 'llama-server.exe' }).Count -gt 0 }
function Start-Cube([string]$root) {
    $env:CUBE_AUTO = '1'
    Start-Process -FilePath (Join-Path $root '2 START CUBE.bat') -WorkingDirectory $root -WindowStyle Minimized
    $h = (Get-Date).Hour
    $part = if ($h -lt 5) { 'night' } elseif ($h -lt 12) { 'morning' } elseif ($h -lt 17) { 'afternoon' } else { 'evening' }
    $wav = Join-Path $here "hello-$part.wav"
    if (Test-Path -LiteralPath $wav) { (New-Object Media.SoundPlayer $wav).PlaySync() }
}
# If the pendrive was pulled out while he was running, close what is left, so the next start is clean
function Clear-Cube([string]$root) { foreach ($p in (Get-Ours $root)) { Stop-Process -Id $p.ProcessId -Force } }

# One look: compares now with before and acts on the change
$script:state = @{ letters = ''; root = ''; gone = 0 }
function Step-Watch($pair) {
    $s = $script:state; $now = Get-Letters
    if ($now -eq $s.letters -and -not $s.gone) { return 'same' }
    $s.letters = $now; $root = Find-Cube $pair
    if ($root) {
        $was = $s.root; $s.root = $root; $back = $s.gone; $s.gone = 0
        if ($was -eq $root) { if ($back) { return 'back' } else { return 'same' } }
        if (Test-Running $root) { return 'running' }
        Start-Cube $root; return 'started'
    }
    if ($s.root) {
        # Waking from sleep can hide a drive for a moment, so wait for three looks
        $s.gone++; if ($s.gone -lt 3) { return 'waiting' }
        Clear-Cube $s.root; $s.root = ''; $s.gone = 0; return 'gone'
    }
    $s.gone = 0; return 'other'
}
if ($Load) { return }

$one = New-Object Threading.Mutex $false, 'Local\CubeAutoStart'
$mine = $false; try { $mine = $one.WaitOne(0) } catch [Threading.AbandonedMutexException] { $mine = $true }
if (-not $mine) { exit }
$pair = Get-Content -LiteralPath (Join-Path $here 'pair.json') -Raw | ConvertFrom-Json
if (-not $pair.serial) { exit }
if ($Skip) { $script:state.letters = Get-Letters; $script:state.root = Find-Cube $pair } else { Start-Sleep -Seconds 6 }
while ($true) { [void](Step-Watch $pair); Start-Sleep -Seconds 2 }
