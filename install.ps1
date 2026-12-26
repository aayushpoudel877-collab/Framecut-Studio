# Installs the panels for the current Windows user. No administrator rights needed. Safe to run again to update.
$ErrorActionPreference = 'Stop'
$from = $PSScriptRoot
$to = Join-Path $env:APPDATA 'Adobe\CEP\extensions\com.captionpanel'

function Find-Tool($name, $package) {
    $cmd = Get-Command "$name.exe" -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $cmd) {
        Write-Host "Installing $name (free) ..."
        winget install --id $package --exact --accept-source-agreements --accept-package-agreements | Out-Host
        $env:Path = [Environment]::GetEnvironmentVariable('Path', 'User') + ';' + [Environment]::GetEnvironmentVariable('Path', 'Machine')
        $cmd = Get-Command "$name.exe" -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    }
    if (-not $cmd) { throw "$name could not be installed. Install it yourself with:  winget install $package  then run Install.bat again." }
    $cmd.Source
}

Write-Host '1 of 6  Helper tools'
$tools = @{ ffmpeg = Find-Tool 'ffmpeg' 'Gyan.FFmpeg'; uv = Find-Tool 'uv' 'astral-sh.uv' }

Write-Host '2 of 6  Panels'
if (Test-Path $to) { Remove-Item $to -Recurse -Force }
New-Item -ItemType Directory -Force $to | Out-Null
foreach ($item in 'CSXS', 'fonts', 'sounds', 'music', 'data') { Copy-Item (Join-Path $from $item) $to -Recurse }
Get-ChildItem $from -File | Where-Object { $_.Extension -in '.html', '.css', '.js', '.jsx', '.py' } | Copy-Item -Destination $to
# no byte order mark, so the panel can read it as JSON
[IO.File]::WriteAllText((Join-Path $to 'config.json'), ($tools | ConvertTo-Json), (New-Object Text.UTF8Encoding $false))

Write-Host '3 of 6  Fonts'
$fontDir = Join-Path $env:LOCALAPPDATA 'Microsoft\Windows\Fonts'
$fontKey = 'HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Fonts'
New-Item -ItemType Directory -Force $fontDir | Out-Null
if (-not (Test-Path $fontKey)) { New-Item -Path $fontKey -Force | Out-Null }
foreach ($font in Get-ChildItem (Join-Path $from 'fonts') -Filter *.ttf) {
    $file = Join-Path $fontDir $font.Name
    if (-not (Test-Path $file)) { Copy-Item $font.FullName $file }
    New-ItemProperty -Path $fontKey -Name "$($font.BaseName) (TrueType)" -Value $file -PropertyType String -Force | Out-Null
}

Write-Host '4 of 6  Letting the Adobe apps load panels that did not come from the Adobe store'
foreach ($version in 11..13) {
    $key = "HKCU:\Software\Adobe\CSXS.$version"
    if (-not (Test-Path $key)) { New-Item -Path $key -Force | Out-Null }
    New-ItemProperty -Path $key -Name PlayerDebugMode -Value '1' -PropertyType String -Force | Out-Null
}

Write-Host '5 of 6  The person finder, the script fitter and the sound maker (about 300 MB, once), so that they work without internet'
$null | & $tools.uv run --no-project --python 3.11 --with onnxruntime-directml==1.24.4 --with numpy python (Join-Path $to 'person.py') get
$failed = $LASTEXITCODE
$null | & $tools.uv run --no-project --python 3.11 --with espeakng-loader==0.2.4 --with numpy python (Join-Path $to 'align.py') get
$failed += $LASTEXITCODE
$null | & $tools.uv run --no-project --python 3.11 --with 'earshot @ https://github.com/Leonxlnx/earshot/archive/613c86743cc912c1dbbbf7a8c54ac472184b5b05.zip' earshot --help | Out-Null
if ($failed -or $LASTEXITCODE) { Write-Host 'Not all of it could be downloaded now. The panel tries again the first time you use it.' -ForegroundColor Yellow }

Write-Host '6 of 6  Listening to speech, for captions without a script. It needs a free speech model, once.'
Write-Host '        1 = Best, for Nepali (1.6 GB)   2 = Good (1.5 GB)   3 = Fast, English only (0.5 GB)   Enter = later, when you first use it'
$pick = @{ '1' = 'large-v3-turbo'; '2' = 'medium'; '3' = 'small' }["$(Read-Host '        Your choice')".Trim()]
if ($pick) {
    $null | & $tools.uv run --no-project --python 3.11 --with faster-whisper==1.2.1 python (Join-Path $to 'transcribe.py') get $pick
    if ($LASTEXITCODE) { Write-Host 'The model could not be downloaded now. The panel tries again the first time you use it.' -ForegroundColor Yellow }
}

Write-Host ''
Write-Host 'Done. Restart Premiere Pro and After Effects, then open Window > Extensions > Caption Panel.' -ForegroundColor Green
