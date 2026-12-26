# Fast start: copies of the big files on this computer's own disk, used only when CUBE is started from the pendrive.
$fastDir = Join-Path $env:LOCALAPPDATA 'CUBE\fast'
function Get-FastFiles([string]$root) {
    # Every file the engine, the brain, the voice and the hearing load at the start
    $list = @()
    $brain = ''
    $pick = Join-Path $root 'model\brain.txt'
    if (Test-Path -LiteralPath $pick) { $brain = ([IO.File]::ReadAllText($pick)).Trim() }
    if ($brain) { $list += @(Get-Item -LiteralPath (Join-Path $root "model\$brain") -ErrorAction SilentlyContinue) }
    foreach ($d in 'engine', 'voicebox\node_modules', 'voicebox\supertonic', 'voicebox\hearing2') { $p = Join-Path $root $d; if (Test-Path -LiteralPath $p) { $list += @(Get-ChildItem -LiteralPath $p -Recurse -File) } }
    $list += @(Get-Item -LiteralPath (Join-Path $root 'voicebox\node.exe') -ErrorAction SilentlyContinue)
    return @($list | Where-Object { $_ })
}
function Test-Same($from, [string]$to) {
    if (-not (Test-Path -LiteralPath $to)) { return $false }
    $t = Get-Item -LiteralPath $to
    return $t.Length -eq $from.Length -and [Math]::Abs(($t.LastWriteTimeUtc - $from.LastWriteTimeUtc).TotalSeconds) -lt 3
}
# Brings the copies up to date. Returns true when all of them are there and right
function Sync-Fast([string]$root) {
    $base = $root.TrimEnd('\', '/')
    $todo = @(Get-FastFiles $root | ForEach-Object { $to = Join-Path $fastDir $_.FullName.Substring($base.Length + 1); if (-not (Test-Same $_ $to)) { @{ from = $_; to = $to } } })
    if (-not $todo.Count) { return $true }
    $need = 0; foreach ($x in $todo) { $need += $x.from.Length }
    $free = (New-Object IO.DriveInfo ([IO.Path]::GetPathRoot($fastDir))).AvailableFreeSpace
    if ($free -lt $need + 3e9) { Write-Host ("Fast start needs {0:N1} GB on this computer and should leave 3 GB free. There is {1:N1} GB." -f ($need / 1e9), ($free / 1e9)) -ForegroundColor Yellow; return $false }
    Write-Host ("Copying {0:N2} GB to this computer. The next starts will be much quicker." -f ($need / 1e9)) -ForegroundColor Cyan
    $done = 0; $said = -1
    foreach ($x in $todo) {
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $x.to) | Out-Null
        $part = $x.to + '.part'
        $in = [IO.File]::OpenRead($x.from.FullName); $out = [IO.File]::Create($part); $buf = New-Object byte[] 4194304
        try { while (($n = $in.Read($buf, 0, $buf.Length)) -gt 0) { $out.Write($buf, 0, $n); $done += $n; $pc = [int][Math]::Floor($done * 20 / $need) * 5; if ($pc -ne $said) { $said = $pc; Write-Host "  $pc%" } } } finally { $in.Dispose(); $out.Dispose() }
        if ((Get-Item -LiteralPath $part).Length -ne $x.from.Length) { Remove-Item -LiteralPath $part -Force; return $false }
        if (Test-Path -LiteralPath $x.to) { Remove-Item -LiteralPath $x.to -Force }
        Move-Item -LiteralPath $part -Destination $x.to
        (Get-Item -LiteralPath $x.to).LastWriteTimeUtc = $x.from.LastWriteTimeUtc
    }
    return $true
}
# Where to load from: the copies when fast start is on and complete, else the pendrive
function Get-LoadRoot([string]$root) {
    if (-not (Test-Path -LiteralPath (Join-Path $fastDir 'on.txt'))) { return $root }
    try { if (Sync-Fast $root) { return $fastDir } } catch { Write-Host "Fast start is resting: $($_.Exception.Message)" -ForegroundColor Yellow }
    return $root
}
