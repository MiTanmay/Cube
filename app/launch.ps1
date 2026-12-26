# Starts the engine, opens the interface, and cleans up when the window closes.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = Split-Path -Parent $PSScriptRoot
$ui   = Join-Path $root 'ui'
$proc = $null
$prof = $null
$code = 0
$voice = $null

try {
    $oldRobot = Join-Path $root 'ui\robot.js'
    if ((Test-Path -LiteralPath $oldRobot) -and (Test-Path -LiteralPath (Join-Path $root 'ui\view.js'))) { Remove-Item -LiteralPath $oldRobot -Force -ErrorAction SilentlyContinue }
    $needed = 'engine\llama-server.exe', 'model\brain.txt', 'voicebox\node.exe', 'voicebox\node_modules\sherpa-onnx-node\package.json', 'voicebox\node_modules\sherpa-onnx-win-x64\sherpa-onnx.node', 'voicebox\supertonic\vector_estimator.int8.onnx', 'voicebox\hearing2\ready.txt'
    $missing = @($needed | Where-Object { -not (Test-Path -LiteralPath (Join-Path $root $_)) })
    if ($missing.Count) {
        $net = $false
        try { [Net.Dns]::GetHostAddresses('huggingface.co') | Out-Null; $net = $true } catch { }
        if ($net) {
            Write-Host 'Installing an update first. This happens once, please leave this window open.' -ForegroundColor Cyan
            & (Join-Path $PSScriptRoot 'setup.ps1') -FromLaunch
        } else { Write-Host 'An update is waiting. Connect to the internet and start CUBE again to get it.' -ForegroundColor Yellow }
    }

    # Load from this computer's own disk when fast start is on here, else from the pendrive
    . (Join-Path $PSScriptRoot 'cache.ps1')
    try { $mineW = Join-Path $env:LOCALAPPDATA 'CUBE\auto\watch.ps1'; if ((Test-Path -LiteralPath $mineW) -and (Get-FileHash -LiteralPath $mineW).Hash -ne (Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'watch.ps1')).Hash) { & (Join-Path $PSScriptRoot 'autostart.ps1') -On } } catch { }
    $load = Get-LoadRoot $root
    $fast = $load -ne $root
    $server = Get-ChildItem -LiteralPath (Join-Path $load 'engine') -Recurse -Filter 'llama-server.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
    # model\brain.txt names the brain that won the test on this computer
    $pick = Join-Path $root 'model\brain.txt'
    $model = $null
    if (Test-Path -LiteralPath $pick) { $model = Get-Item -LiteralPath (Join-Path $load ('model\' + ([IO.File]::ReadAllText($pick)).Trim())) -ErrorAction SilentlyContinue }
    if (-not $model) { $model = Get-ChildItem -LiteralPath (Join-Path $root 'model') -Filter '*.gguf' -ErrorAction SilentlyContinue | Select-Object -First 1 }
    if (-not $server -or -not $model) { throw "Run '1 SETUP' first." }

    $freeGb = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1MB
    if ($freeGb -lt 2.5) {
        Write-Host ("Only {0:N1} GB of memory is free. Close some browser tabs or apps if it is slow." -f $freeGb) -ForegroundColor Yellow
    }

    # Anything left running from a CUBE that was not closed properly would hold memory and the usual address
    $prof = Join-Path $env:LOCALAPPDATA 'CUBE\window'
    $ours = @((Join-Path $root 'voicebox\node.exe'), (Join-Path $fastDir 'voicebox\node.exe')) + @($root, $fastDir | ForEach-Object { Get-ChildItem -LiteralPath (Join-Path $_ 'engine') -Recurse -Filter 'llama-server.exe' -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName } })
    Get-CimInstance Win32_Process -Filter "Name='llama-server.exe' OR Name='node.exe' OR Name='msedge.exe' OR Name='chrome.exe'" -ErrorAction SilentlyContinue |
        Where-Object { ($ours -contains $_.ExecutablePath) -or ($_.CommandLine -and $_.CommandLine.Contains($prof)) } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 400

    # The weaker brain is no longer needed once the test has picked a winner
    $won = Join-Path $root 'model\brain.txt'; $loser = Join-Path $root 'model\Qwen3.5-2B-Q4_K_M.gguf'
    if ((Test-Path -LiteralPath $won) -and (Test-Path -LiteralPath $loser)) {
        $best = ([IO.File]::ReadAllText($won)).Trim()
        if ($best -like 'MiniCPM5*' -and (Test-Path -LiteralPath (Join-Path $root "model\$best"))) { Remove-Item -LiteralPath $loser -Force -ErrorAction SilentlyContinue }
    }

    # Use the same address when possible, so Edge remembers that the microphone is allowed
    $port = 0
    foreach ($try in 47821..47840) {
        try { $l = New-Object System.Net.Sockets.TcpListener ([System.Net.IPAddress]::Loopback, $try); $l.Start(); $l.Stop(); $port = $try; break } catch { }
    }
    if (-not $port) { throw 'No free network port was found.' }
    $url = "http://127.0.0.1:$port"

    $log  = Join-Path $env:TEMP "slate-engine-$port.log"
    $uiArg = $ui.TrimEnd('\')
    $basic = "-m `"$($model.FullName)`" --path `"$uiArg`" --host 127.0.0.1 --port $port --reasoning off --log-file `"$log`""
    # Voice and hearing. From the pendrive they load after the brain, because it can only read one thing well at a time. From the computer's disk all load together.
    $startVoice = {
        $query = ''
        $box  = Join-Path $load 'voicebox'
        $node = Join-Path $box 'node.exe'
        $vlog = Join-Path $env:TEMP "slate-voice-$port"
        if (Test-Path -LiteralPath (Join-Path $box 'supertonic\vector_estimator.int8.onnx')) {
            $l = New-Object System.Net.Sockets.TcpListener ([System.Net.IPAddress]::Loopback, 0)
            $l.Start(); $vport = $l.LocalEndpoint.Port; $l.Stop()
            $vargs = "`"$(Join-Path $PSScriptRoot 'voice.js')`" --port $vport --brain $url --engine `"$box`" --model `"$(Join-Path $box 'supertonic')`""
            # The newer hearing when it is there, else the older one
            $hear = @('hearing2\ready.txt', 'parakeet\encoder.int8.onnx') | Where-Object { Test-Path -LiteralPath (Join-Path $box $_) } | Select-Object -First 1
            if ($hear) { $vargs += " --ears `"$(Split-Path -Parent (Join-Path $box $hear))`"" }
            if (-not $fast) { $vargs += ' --after' }
            $voice = Start-Process -FilePath $node -ArgumentList $vargs -WorkingDirectory $box -WindowStyle Hidden -RedirectStandardOutput "$vlog.txt" -RedirectStandardError "$vlog-err.txt" -PassThru
            $query = "?voice=$vport"; if ($env:CUBE_AUTO) { $query += '&auto=1' }
        }
    }
    . $startVoice
    $browser = @(
        "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
        "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"
    ) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1

    # The window opens at once with the boot screen, which goes on to CUBE when all of him is loaded
    $page = "$url/$query"
    if ($voice) {
        $page = "http://127.0.0.1:$vport/boot?go=" + [Uri]::EscapeDataString("$url/$query")
        for ($i = 0; $i -lt 60 -and -not $voice.HasExited; $i++) { try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1', $vport); $c.Close(); break } catch { Start-Sleep -Milliseconds 250 } }
        if ($voice.HasExited) { $page = '' }
    }
    $win = $null
    $openWindow = {
        # Its own small browser profile. It remembers the microphone answer; chats are never saved.
        try { & $node (Join-Path $PSScriptRoot 'allowmic.js') $prof $vport 2>&1 | Out-Null } catch { }
        $bArgs = "--app=`"$page`" --user-data-dir=`"$prof`" --no-first-run --no-default-browser-check --disable-background-mode --autoplay-policy=no-user-gesture-required --disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-features=CalculateNativeWinOcclusion --enable-features=SystemLoopbackAsAecReference --start-maximized"
        $win = Start-Process -FilePath $browser -ArgumentList $bArgs -PassThru
        # His entrance song needs Spotify. It takes a while to load, so it starts now, minimised
        try {
            $spot = Join-Path $env:APPDATA 'Spotify\Spotify.exe'; $mem = Join-Path (Split-Path $PSScriptRoot) 'cube-memory.json'
            $silent = (Test-Path -LiteralPath $mem) -and ((Get-Content -LiteralPath $mem -Raw) -match '"song":\s*""')
            if (-not $silent -and (Test-Path -LiteralPath $spot) -and -not (Get-Process Spotify -ErrorAction SilentlyContinue)) { Start-Process -FilePath $spot -ArgumentList '--force-renderer-accessibility' -WindowStyle Minimized }
        } catch { }
    }
    if ($browser -and $voice -and $page) { . $openWindow }
    if ($fast) { Write-Host 'Waking CUBE...' } else { Write-Host 'Waking CUBE. From a pendrive this can take a minute or more. "4 FASTER START" makes it quick on your own computer.' }
    $ready = $false
    # Two lanes: one for talking and one that turns unusual wording into commands. If that does not start, the plain way does.
    foreach ($lanes in '-c 7168 -np 2 --kv-unified', '-c 6144 -np 1') {
        $proc = Start-Process -FilePath $server.FullName -ArgumentList "$basic $lanes" -WorkingDirectory $server.DirectoryName -WindowStyle Hidden -PassThru
        $limit = (Get-Date).AddMinutes(6)
        while ((Get-Date) -lt $limit -and -not $proc.HasExited) {
            if ($win -and $win.HasExited) { throw 'The window was closed while CUBE was starting.' }
            try {
                $r = Invoke-WebRequest -UseBasicParsing -Uri "$url/health" -TimeoutSec 3
                if ($r.StatusCode -eq 200) { $ready = $true; break }
            } catch { }
            Write-Host '.' -NoNewline
            Start-Sleep -Milliseconds 400
        }
        if ($ready -or -not $proc.HasExited) { break }
    }
    if ($proc.HasExited) { throw "The engine stopped while starting. Details: $log" }
    if (-not $ready) { throw "The engine took too long to load. Details: $log" }
    Write-Host "`nOnline. Close the CUBE window to shut down."

    $restarts = 0

    $tracked = $false
    if ($browser) {
        if (-not $win) { $page = "$url/$query"; . $openWindow }
        $gone = 0
        while (-not $win.HasExited) {
            if ($proc.HasExited) { throw "The engine stopped unexpectedly. Details: $log" }
            if ($voice -and $voice.HasExited -and $restarts -lt 3) {
                # Bring the voice back on the same address if it ever stops
                $restarts++
                $voice = Start-Process -FilePath $node -ArgumentList $vargs -WorkingDirectory $box -WindowStyle Hidden -RedirectStandardOutput "$vlog.txt" -RedirectStandardError "$vlog-err.txt" -PassThru
            }
            $win.Refresh()
            if ($win.MainWindowHandle -ne [IntPtr]::Zero) { $tracked = $true; $gone = 0 }
            elseif ($tracked) { $gone++; if ($gone -ge 4) { break } }
            Start-Sleep -Milliseconds 700
        }
    }
    if (-not $tracked) {
        if (-not $browser) { Start-Process $url }
        Write-Host "CUBE is at $url"
        Read-Host 'Press Enter here to shut it down' | Out-Null
    }
} catch {
    Write-Host "`nCUBE: $($_.Exception.Message)" -ForegroundColor Red
    $code = 1
    if ($win -and -not $win.HasExited) { [void]$win.CloseMainWindow() }
} finally {
    if ($voice) {
        # Let a running screen recording finish its file
        $cam = Join-Path $root 'voicebox\ffmpeg.exe'
        $busy = Join-Path $root 'voicebox\saving.txt'; Start-Sleep -Milliseconds 700
        for ($i = 0; $i -lt 360 -and ((Test-Path -LiteralPath $busy) -or @(Get-Process -Name 'ffmpeg' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $cam }).Count); $i++) { if ($i -eq 4) { Write-Host 'Saving your recording. Please wait...' }; Start-Sleep -Milliseconds 500 }
        $end = if ($voice.HasExited) { "stopped by itself, exit code $($voice.ExitCode)" } else { 'closed normally' }
        if (-not $voice.HasExited) { Stop-Process -Id $voice.Id -Force -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 400 }
        try {
            $tail = @("Voice: $end, restarts: $restarts") + @(Get-Content -LiteralPath "$vlog-err.txt" -Tail 20)
            Add-Content -LiteralPath (Join-Path $root 'voice-log.txt') -Value $tail
            Remove-Item -LiteralPath "$vlog.txt", "$vlog-err.txt" -Force
        } catch { }
    }
    if ($proc -and -not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
}
if ($code -eq 0) { Write-Host 'Shut down. You can eject the pendrive.'; Start-Sleep -Seconds 2 }
exit $code
