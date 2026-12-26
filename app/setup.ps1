# Downloads the AI engine and model onto this drive. Safe to run again.
param([switch]$FromLaunch)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$log = Join-Path (Split-Path -Parent $PSScriptRoot) 'setup-log.txt'
try { Start-Transcript -LiteralPath $log -Force | Out-Null } catch { }
$root   = Split-Path -Parent $PSScriptRoot
$engine = Join-Path $root 'engine'
$models = Join-Path $root 'model'
$tag    = 'b12939'
$zipUrl = "https://github.com/ggml-org/llama.cpp/releases/download/$tag/llama-$tag-bin-win-cpu-x64.zip"
$repo   = 'unsloth/Qwen3.5-2B-GGUF'
$name   = 'Qwen3.5-2B-Q4_K_M.gguf'
$model  = Join-Path $models $name

function Get-File($url, $dest) {
    & curl.exe -L --fail --retry 5 --retry-delay 3 -C - -o $dest $url
    if ($LASTEXITCODE -ne 0) {
        throw "Download failed (curl code $LASTEXITCODE). Check the internet and run setup again; it resumes where it stopped."
    }
}

try {
    New-Item -ItemType Directory -Force -Path $engine, $models | Out-Null

    # Space still needed, allowing for a partly finished model download
    $part = "$model.part"
    $have = 0
    if (Test-Path -LiteralPath (Join-Path $models 'brain.txt')) { $have = 1.285e9 }
    if (Test-Path -LiteralPath $model) { $have = (Get-Item -LiteralPath $model).Length }
    elseif ($have -eq 0 -and (Test-Path -LiteralPath $part)) { $have = (Get-Item -LiteralPath $part).Length }
    $need = [Math]::Max(0, 1.285e9 - $have)
    if (-not (Get-ChildItem -LiteralPath $engine -Recurse -Filter 'llama-server.exe')) { $need += 0.1e9 }
    if (-not (Test-Path -LiteralPath (Join-Path $root 'voicebox\supertonic\vector_estimator.int8.onnx'))) { $need += 0.32e9 }
    $old2 = Join-Path $root 'voicebox\parakeet'
    $new2 = Join-Path $root 'voicebox\hearing2'
    if (-not (Test-Path -LiteralPath (Join-Path $new2 'ready.txt'))) { $need += 0.67e9 }
    if (-not (Test-Path -LiteralPath (Join-Path $models 'brain.txt')) -and -not (Test-Path -LiteralPath (Join-Path $models 'MiniCPM5-2B-Q4_K_M.gguf'))) {
        $half = Join-Path $models 'MiniCPM5-2B-Q4_K_M.gguf.part'
        $need += 1.57e9
        if (Test-Path -LiteralPath $half) { $need -= (Get-Item -LiteralPath $half).Length }
    }
    $free = (New-Object System.IO.DriveInfo ([IO.Path]::GetPathRoot($root))).AvailableFreeSpace
    Write-Host ("Free space on this drive: {0:N2} GB. Needed: {1:N2} GB." -f ($free / 1e9), ($need / 1e9))
    if ($free -lt $need) { throw ("Not enough space. Please free up {0:N2} GB more on the pendrive." -f (($need - $free) / 1e9)) }

    $server = Get-ChildItem -LiteralPath $engine -Recurse -Filter 'llama-server.exe' | Select-Object -First 1
    if (-not $server) {
        Write-Host "`n[1/3] Downloading the engine (llama.cpp $tag)..."
        $zip = Join-Path $env:TEMP "slate-$tag.zip"
        if (Test-Path -LiteralPath $zip) { Remove-Item -LiteralPath $zip }
        Get-File $zipUrl $zip
        Expand-Archive -LiteralPath $zip -DestinationPath $engine -Force
        Remove-Item -LiteralPath $zip
        $server = Get-ChildItem -LiteralPath $engine -Recurse -Filter 'llama-server.exe' | Select-Object -First 1
        if (-not $server) { throw 'The engine zip did not contain llama-server.exe.' }
    } else { Write-Host "`n[1/3] Engine already here." }

    # Carry the Visual C++ runtime along, for computers that do not have it
    foreach ($dll in 'vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll') {
        $src = Join-Path $env:SystemRoot "System32\$dll"
        $dst = Join-Path $server.DirectoryName $dll
        if ((Test-Path -LiteralPath $src) -and -not (Test-Path -LiteralPath $dst)) { Copy-Item -LiteralPath $src -Destination $dst }
    }

    if (-not (Test-Path -LiteralPath $model) -and -not (Test-Path -LiteralPath (Join-Path $models 'brain.txt'))) {
        Write-Host "`n[2/3] Downloading the AI model (1.28 GB). This is the long part..."
        Get-File "https://huggingface.co/$repo/resolve/main/$name" $part
        Write-Host 'Checking the file...'
        $want = $null
        try {
            $list = Invoke-RestMethod -UseBasicParsing "https://huggingface.co/api/models/$repo/tree/main"
            $want = ($list | Where-Object { $_.path -eq $name }).lfs.oid
        } catch { Write-Host 'Could not fetch the checksum, checking size only.' }
        if ($want) {
            $got = (Get-FileHash -LiteralPath $part -Algorithm SHA256).Hash
            if ($got -ne $want) {
                Remove-Item -LiteralPath $part
                throw 'The model file was damaged and has been removed. Run setup again.'
            }
        } elseif ((Get-Item -LiteralPath $part).Length -lt 1.2e9) {
            throw 'The model file is incomplete. Run setup again.'
        }
        Move-Item -LiteralPath $part -Destination $model
    } else { Write-Host "`n[2/3] Model already here." }

    # Voice: Node runs sherpa-onnx, which speaks with Supertonic 3. All from official packages, checked before use.
    Write-Host "`n[3/3] Getting the fast voice (about 200 MB)..."
    $box  = Join-Path $root 'voicebox'
    $mods = Join-Path $box 'node_modules'
    $say  = Join-Path $box 'supertonic'
    New-Item -ItemType Directory -Force -Path $mods, $say | Out-Null
    $packs = @(
        @('node-win-x64', '22.24.0', 'kcGI+31u7rooH/vOQqZI5LE3VgMqc9HtShJFJUS66gOHkkQtA15jDr0ZTKKdRRQh0U8UMFr3pTEhtyLyb855RA==', (Join-Path $box 'node.exe')),
        @('sherpa-onnx-node', '2.0.4', 'VAwp1vsgjFH7k9OyLiAldKujzEGW7fUqXxBLgYfxIA4nQoJL5sHbpuMA+xfT0bo6XIIlOMPQUMTHaVR96++BhA==', (Join-Path $mods 'sherpa-onnx-node\package.json')),
        @('sherpa-onnx-win-x64', '2.0.4', 'Lf1A2KpglbuiGpGDZYmZmsCmo52VzpKJD/3UU2ZGbva1vx2SdrOy6regSTJEJ5+qLS+eyJTYZ6O78gwWNFPR3g==', (Join-Path $mods 'sherpa-onnx-win-x64\sherpa-onnx.node'))
    )
    foreach ($p in $packs) {
        if (Test-Path -LiteralPath $p[3]) { continue }
        $tgz = Join-Path $env:TEMP "slate-$($p[0]).tgz"
        if (Test-Path -LiteralPath $tgz) { Remove-Item -LiteralPath $tgz }
        Get-File "https://registry.npmjs.org/$($p[0])/-/$($p[0])-$($p[1]).tgz" $tgz
        $sha = [Security.Cryptography.SHA512]::Create()
        $sum = [Convert]::ToBase64String($sha.ComputeHash([IO.File]::ReadAllBytes($tgz)))
        if ($sum -ne $p[2]) { Remove-Item -LiteralPath $tgz; throw "The download of $($p[0]) was damaged. Run setup again." }
        $open = Join-Path $env:TEMP "slate-$($p[0])"
        New-Item -ItemType Directory -Force -Path $open | Out-Null
        & tar.exe -xzf $tgz -C $open
        if ($LASTEXITCODE -ne 0) { throw "Could not unpack $($p[0])." }
        if ($p[0] -eq 'node-win-x64') { Copy-Item -LiteralPath (Join-Path $open 'package\bin\node.exe') -Destination $p[3] }
        else {
            $into = Split-Path -Parent $p[3]
            New-Item -ItemType Directory -Force -Path $into | Out-Null
            Copy-Item -Path (Join-Path $open 'package\*') -Destination $into -Recurse -Force
        }
        Remove-Item -LiteralPath $tgz
    }
    foreach ($dll in 'vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll') {
        $src = Join-Path $env:SystemRoot "System32\$dll"
        $dst = Join-Path $mods "sherpa-onnx-win-x64\$dll"
        if ((Test-Path -LiteralPath $src) -and -not (Test-Path -LiteralPath $dst)) { Copy-Item -LiteralPath $src -Destination $dst }
    }
    foreach ($f in 'tts.json', 'unicode_indexer.bin', 'voice.bin', 'duration_predictor.int8.onnx', 'text_encoder.int8.onnx', 'vocoder.int8.onnx', 'vector_estimator.int8.onnx') {
        $to = Join-Path $say $f
        if (-not (Test-Path -LiteralPath $to)) {
            Get-File "https://huggingface.co/csukuangfj2/sherpa-onnx-supertonic-3-tts-int8-2026-05-11/resolve/main/$f" "$to.part"
            Move-Item -LiteralPath "$to.part" -Destination $to
        }
    }

    # Hearing: Parakeet Unified, from the official sherpa-onnx release on GitHub. It is unpacked on the computer first, then copied over.
    $hear = $new2
    if (-not (Test-Path -LiteralPath (Join-Path $new2 'ready.txt'))) {
        Write-Host 'Getting better hearing (about 500 MB). This is the long part...'
        $pack = 'sherpa-onnx-nemo-parakeet-unified-en-0.6b-int8-non-streaming'
        $tbz  = Join-Path $env:TEMP "$pack.tar.bz2"
        $sum  = 'b27b56caa981ab573c6768ba1fb54a00775b34634ac69d8950059f0b3f790eeb'
        if (-not ((Test-Path -LiteralPath $tbz) -and (Get-FileHash -LiteralPath $tbz -Algorithm SHA256).Hash -eq $sum)) {
            Get-File "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$pack.tar.bz2" $tbz
            if ((Get-FileHash -LiteralPath $tbz -Algorithm SHA256).Hash -ne $sum) { Remove-Item -LiteralPath $tbz; throw 'The new hearing was damaged on the way. Start again to download it once more.' }
        }
        Write-Host 'Unpacking it. About a minute...'
        $open = Join-Path $env:TEMP 'cube-hearing2'
        New-Item -ItemType Directory -Force -Path $open, $new2 | Out-Null
        & (Join-Path $env:SystemRoot 'System32\tar.exe') -xf $tbz -C $open
        if ($LASTEXITCODE -ne 0) { throw 'The new hearing could not be unpacked.' }
        Write-Host 'Copying it to the pendrive. This can take a few minutes...'
        foreach ($f in 'tokens.txt', 'ort.config', 'joiner.int8.onnx', 'decoder.int8.onnx', 'encoder.int8.onnx', 'encoder.int8.weights') {
            $from = Join-Path $open "$pack\$f"; $to = Join-Path $new2 $f
            Copy-Item -LiteralPath $from -Destination $to -Force
            if ((Get-Item -LiteralPath $to).Length -ne (Get-Item -LiteralPath $from).Length) { throw 'The copy to the pendrive is incomplete.' }
        }
        Remove-Item -LiteralPath $tbz -Force
        Remove-Item -LiteralPath $open -Recurse -Force
    }

    Write-Host 'Testing the voice and hearing on this computer...'
    $ErrorActionPreference = 'Continue'
    $said = & (Join-Path $box 'node.exe') (Join-Path $PSScriptRoot 'voice.js') --engine $box --model $say --ears $hear 2>&1 | ForEach-Object { "$_" }
    $passed = ($LASTEXITCODE -eq 0)
    $ErrorActionPreference = 'Stop'
    $said | ForEach-Object { Write-Host "  $_" }
    if (-not $passed) { throw 'The voice test failed. Nothing old was deleted.' }
    if (-not (Test-Path -LiteralPath (Join-Path $new2 'ready.txt'))) { Set-Content -LiteralPath (Join-Path $new2 'ready.txt') -Value 'tested' -Encoding ASCII }
    # The new hearing passed its test here, so the older one can go
    foreach ($f in 'tokens.txt', 'joiner.int8.onnx', 'decoder.int8.onnx', 'encoder.int8.onnx') { $x = Join-Path $old2 $f; if (Test-Path -LiteralPath $x) { Remove-Item -LiteralPath $x -Force; Write-Host "Removed old: parakeet $f" } }
    if ((Test-Path -LiteralPath $old2) -and -not (Get-ChildItem -LiteralPath $old2 -Force)) { Remove-Item -LiteralPath $old2 -Force }

    # A stronger brain. It has to load and beat a small test here before CUBE uses it.
    $new = 'MiniCPM5-2B-Q4_K_M.gguf'
    $newPath = Join-Path $models $new
    if (-not (Test-Path -LiteralPath (Join-Path $models 'brain.txt'))) {
        if (-not (Test-Path -LiteralPath $newPath)) {
            Write-Host "`nGetting a smarter brain (1.56 GB). This is the long part..."
            Get-File "https://huggingface.co/openbmb/MiniCPM5-2B-GGUF/resolve/main/$new" "$newPath.part"
            if ((Get-Item -LiteralPath "$newPath.part").Length -lt 1.5e9) { throw 'The new brain is incomplete. Start again to continue the download.' }
            Move-Item -LiteralPath "$newPath.part" -Destination $newPath
        }
        Write-Host 'Comparing the old and new brain on this computer. About 2 minutes...'
        $ErrorActionPreference = 'Continue'
        & (Join-Path $box 'node.exe') (Join-Path $PSScriptRoot 'braintest.js') $server.FullName $models $name $new (Join-Path $root 'brain-log.txt') 2>&1 | ForEach-Object { Write-Host "  $_" }
        $ErrorActionPreference = 'Stop'
    }

    # Remove leftovers of older versions. Only these exact names inside this folder.
    if (Test-Path -LiteralPath (Join-Path $root '2 START CUBE.bat')) {
        # The old voice engine may still be running from a crashed session, which blocks its removal
        $oldExe = Join-Path $root 'kobold\koboldcpp-launcher.exe'
        Get-Process -Name 'koboldcpp-launcher' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $oldExe } | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 500
        foreach ($old in 'kobold', 'speech', 'kobold-log.txt', 'fast-voice-error.txt', 'voice', '2 START SLATE.bat', 'voice-choice.txt') {
            $path = Join-Path $root $old
            if (Test-Path -LiteralPath $path) {
                try { Remove-Item -LiteralPath $path -Recurse -Force; Write-Host "Removed old: $old" }
                catch { Write-Host "Could not remove $old. You can delete it yourself." -ForegroundColor Yellow }
            }
        }
    }

    # The brain comparison is done, so the loser can go
    $won = Join-Path $models 'brain.txt'
    if ((Test-Path -LiteralPath $won) -and ([IO.File]::ReadAllText($won)).Trim() -eq $new -and (Test-Path -LiteralPath $newPath) -and (Test-Path -LiteralPath $model)) {
        try { Remove-Item -LiteralPath $model -Force; Write-Host 'Removed old: the weaker brain' } catch { }
    }

    if (-not $FromLaunch) { Write-Host "`nDone. Now double-click '2 START CUBE'." -ForegroundColor Green }
} catch {
    Write-Host "`nSETUP STOPPED: $($_.Exception.Message)" -ForegroundColor Red
    try { Stop-Transcript | Out-Null } catch { }
    exit 1
}
try { Stop-Transcript | Out-Null } catch { }
