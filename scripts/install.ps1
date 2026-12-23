param([switch]$SessionOnly)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'Programs\xcsync'
$target = Join-Path $dir 'xcsync.js'
$launcher = Join-Path $dir 'xcsync.cmd'
$powershellLauncher = Join-Path $dir 'xcsync-launcher.ps1'
function Find-OpenCode {
  $candidates = @()
  if ($env:XCSYNC_OPENCODE_CLI) { $candidates += $env:XCSYNC_OPENCODE_CLI }
  $command = Get-Command opencode.exe -CommandType Application -ErrorAction SilentlyContinue
  if ($command) { $candidates += $command.Source }
  $command = Get-Command opencode -CommandType Application -ErrorAction SilentlyContinue
  if ($command) { $candidates += $command.Source }
  $userHome = $env:USERPROFILE
  if (!$userHome) { $userHome = $env:HOME }
  $local = $env:LOCALAPPDATA
  if (!$local) { $local = Join-Path $userHome 'AppData\Local' }
  $appData = $env:APPDATA
  if (!$appData) { $appData = Join-Path $userHome 'AppData\Roaming' }
  $config = $env:XDG_CONFIG_HOME
  if (!$config) { $config = Join-Path $userHome '.config' }
  $nativeArch = $env:PROCESSOR_ARCHITEW6432
  if (!$nativeArch) { $nativeArch = $env:PROCESSOR_ARCHITECTURE }
  $arch = if ($nativeArch -match 'ARM64') { 'arm64' } else { 'x64' }
  $configRoots = @($appData)
  if ($config -ne $appData) { $configRoots += $config }
  foreach ($configRoot in $configRoots) {
    $desktopRoots = Get-ChildItem -LiteralPath $configRoot -Directory -Filter 'ai.opencode.desktop*' -ErrorAction SilentlyContinue
    foreach ($desktopRoot in $desktopRoots) {
      $root = Join-Path $desktopRoot.FullName 'cli'
      if (Test-Path -LiteralPath $root -PathType Container) {
        $candidates += Get-ChildItem -LiteralPath $root -Directory | Where-Object { $_.Name -match "^\d+\.\d+\.\d+-$arch$" } | Sort-Object { [version]($_.Name -replace '-.*$','') } -Descending | ForEach-Object { Join-Path $_.FullName 'opencode-cli.exe' }
      }
    }
  }
  $roots = @((Join-Path $local 'Programs'), $env:ProgramFiles, $env:ProgramW6432, ${env:ProgramFiles(x86)}) | Where-Object { $_ }
  foreach ($root in $roots) {
    foreach ($name in 'OpenCode', 'OpenCode Beta', 'OpenCode Dev') {
      $candidates += Join-Path $root "$name\resources\opencode-cli.exe"
    }
  }
  foreach ($candidate in $candidates | Select-Object -Unique) {
    if (!(Test-Path -LiteralPath $candidate -PathType Leaf)) { continue }
    try {
      $output = (& $candidate --version 2>$null | Out-String).Trim()
      if ($LASTEXITCODE -eq 0 -and $output -match '(?:^|\s)v?2\.(\d+)\.(\d+)') {
        if ([int]$Matches[1] -gt 4 -or ([int]$Matches[1] -eq 4 -and [int]$Matches[2] -ge 3)) { return $candidate }
      }
    } catch {
      continue
    }
  }
}
if (!(Find-OpenCode) -and !(Get-Command bun -ErrorAction SilentlyContinue)) { throw 'Install OpenCode Desktop, the OpenCode CLI, or Bun first.' }
$existing = Get-Command xcsync -ErrorAction SilentlyContinue
if ($existing -and $existing.Source -ne $launcher) { throw 'Remove the previous xcsync executable before installing.' }
foreach ($file in $target,$launcher,$powershellLauncher) {
  $sumFile = if ($file -eq $target) { "$target.sha256" } elseif ($file -eq $launcher) { "$launcher.sha256" } else { "$powershellLauncher.sha256" }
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
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0xcsync-launcher.ps1" %*
exit /b %errorlevel%
'@ | Set-Content -Encoding Ascii $launcher
  @'
$ErrorActionPreference = 'Stop'
function Find-OpenCode {
  $candidates = @()
  if ($env:XCSYNC_OPENCODE_CLI) { $candidates += $env:XCSYNC_OPENCODE_CLI }
  $command = Get-Command opencode.exe -CommandType Application -ErrorAction SilentlyContinue
  if ($command) { $candidates += $command.Source }
  $command = Get-Command opencode -CommandType Application -ErrorAction SilentlyContinue
  if ($command) { $candidates += $command.Source }
  $userHome = $env:USERPROFILE
  if (!$userHome) { $userHome = $env:HOME }
  $appData = $env:APPDATA
  if (!$appData) { $appData = Join-Path $userHome 'AppData\Roaming' }
  $config = $env:XDG_CONFIG_HOME
  $local = $env:LOCALAPPDATA
  if (!$config) { $config = Join-Path $userHome '.config' }
  if (!$local) { $local = Join-Path $userHome 'AppData\Local' }
  $nativeArch = $env:PROCESSOR_ARCHITEW6432
  if (!$nativeArch) { $nativeArch = $env:PROCESSOR_ARCHITECTURE }
  $arch = if ($nativeArch -match 'ARM64') { 'arm64' } else { 'x64' }
  $configRoots = @($appData)
  if ($config -ne $appData) { $configRoots += $config }
  foreach ($configRoot in $configRoots) {
    $desktopRoots = Get-ChildItem -LiteralPath $configRoot -Directory -Filter 'ai.opencode.desktop*' -ErrorAction SilentlyContinue
    foreach ($desktopRoot in $desktopRoots) {
      $root = Join-Path $desktopRoot.FullName 'cli'
      if (Test-Path -LiteralPath $root -PathType Container) {
        $candidates += Get-ChildItem -LiteralPath $root -Directory | Where-Object { $_.Name -match "^\d+\.\d+\.\d+-$arch$" } | Sort-Object { [version]($_.Name -replace '-.*$','') } -Descending | ForEach-Object { Join-Path $_.FullName 'opencode-cli.exe' }
      }
    }
  }
  $roots = @((Join-Path $local 'Programs'), $env:ProgramFiles, $env:ProgramW6432, ${env:ProgramFiles(x86)}) | Where-Object { $_ }
  foreach ($root in $roots) {
    foreach ($name in 'OpenCode', 'OpenCode Beta', 'OpenCode Dev') {
      $candidates += Join-Path $root "$name\resources\opencode-cli.exe"
    }
  }
  foreach ($candidate in $candidates | Select-Object -Unique) {
    if (!(Test-Path -LiteralPath $candidate -PathType Leaf)) { continue }
    try {
      $output = (& $candidate --version 2>$null | Out-String).Trim()
      if ($LASTEXITCODE -eq 0 -and $output -match '(?:^|\s)v?2\.(\d+)\.(\d+)') {
        if ([int]$Matches[1] -gt 4 -or ([int]$Matches[1] -eq 4 -and [int]$Matches[2] -ge 3)) { return $candidate }
      }
    } catch {
      continue
    }
  }
}
$cli = Find-OpenCode
$env:BUN_BE_BUN = '1'
if ($cli) {
  $env:XCSYNC_OPENCODE_CLI = $cli
  & $cli (Join-Path $PSScriptRoot 'xcsync.js') @args
} else {
  $bun = (Get-Command bun -ErrorAction SilentlyContinue).Source
  if (!$bun) { throw 'OpenCode Desktop, a compatible CLI, or Bun is unavailable.' }
  & $bun (Join-Path $PSScriptRoot 'xcsync.js') @args
}
exit $LASTEXITCODE
'@ | Set-Content -Encoding UTF8 $powershellLauncher
  Set-Content "$launcher.sha256" (Get-FileHash $launcher).Hash
  Set-Content "$powershellLauncher.sha256" (Get-FileHash $powershellLauncher).Hash
  $path = [Environment]::GetEnvironmentVariable('Path','User')
  if (!$SessionOnly -and ($path -split ';') -notcontains $dir) { [Environment]::SetEnvironmentVariable('Path',"$dir;$path",'User') }
  $env:Path = "$dir;$env:Path"
  Write-Output 'Installed. Run xcsync to start.'
} finally {
  Remove-Item -Force -ErrorAction SilentlyContinue $tmp, "$tmp.sha256"
}
