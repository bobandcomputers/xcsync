param([switch]$SessionOnly)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'Programs\xcsync'
$target = Join-Path $dir 'xcsync.js'
$launcher = Join-Path $dir 'xcsync.cmd'
if (!(Get-Command opencode -CommandType Application -ErrorAction SilentlyContinue)) { throw 'Install the OpenCode CLI first and make sure opencode is on PATH.' }
$existing = Get-Command xcsync -ErrorAction SilentlyContinue
if ($existing -and $existing.Source -ne $launcher) { throw 'Remove the previous xcsync executable before installing.' }
foreach ($file in $target,$launcher) {
  $sumFile = if ($file -eq $target) { "$target.sha256" } else { "$launcher.sha256" }
  if ((Test-Path $file) -and (!(Test-Path $sumFile) -or (Get-FileHash $file).Hash -ne (Get-Content $sumFile))) { throw "Unmanaged file at $file" }
}
$base = 'https://github.com/bobandcomputers/xcsync/releases/latest/download'
$asset = 'xcsync.js'
$tmp = [IO.Path]::GetTempFileName()
try {
  Invoke-WebRequest -UseBasicParsing "$base/$asset" -OutFile $tmp
  $manifest = "$tmp.sha256"
  Invoke-WebRequest -UseBasicParsing "$base/SHA256SUMS" -OutFile $manifest
  $sums = Get-Content $manifest
  $hash = (Get-FileHash $tmp -Algorithm SHA256).Hash
  if ($sums -notcontains "$hash  $asset") { throw 'Checksum verification failed.' }
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  Move-Item -Force $tmp $target
  Set-Content "$target.sha256" $hash
  @'
@echo off
setlocal
set "BUN_BE_BUN=1"
"%ComSpec%" /d /c opencode --no-env-file --no-install --config=NUL "%~dp0xcsync.js" %*
exit /b %errorlevel%
'@ | Set-Content -Encoding Ascii $launcher
  Set-Content "$launcher.sha256" (Get-FileHash $launcher).Hash
  $path = [Environment]::GetEnvironmentVariable('Path','User')
  if (!$SessionOnly -and ($path -split ';') -notcontains $dir) { [Environment]::SetEnvironmentVariable('Path',"$dir;$path",'User') }
  $env:Path = "$dir;$env:Path"
  Write-Output 'Installed. Run xcsync to start.'
} finally {
  Remove-Item -Force -ErrorAction SilentlyContinue $tmp, "$tmp.sha256"
}
