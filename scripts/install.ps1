$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'Programs\xcsync'
$target = Join-Path $dir 'xcsync.exe'
$existing = Get-Command xcsync -ErrorAction SilentlyContinue
if ($existing -and $existing.Source -ne $target) { throw 'Another xcsync is installed. Download the portable executable under a different name.' }
if ((Test-Path $target) -and ((Get-FileHash $target).Hash -ne (Get-Content "$target.sha256"))) { throw "Unmanaged file at $target" }
$base = 'https://github.com/bobandcomputers/xcsync/releases/latest/download'
$asset = 'xcsync-windows-x64.exe'
$tmp = [IO.Path]::GetTempFileName()
try {
  Invoke-WebRequest -UseBasicParsing "$base/$asset" -OutFile $tmp
  $sums = Invoke-RestMethod "$base/SHA256SUMS"
  $hash = (Get-FileHash $tmp -Algorithm SHA256).Hash
  if (($sums -split '\r?\n') -notcontains "$hash  $asset") { throw 'Checksum verification failed.' }
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  Move-Item -Force $tmp $target
  Set-Content "$target.sha256" $hash
  $path = [Environment]::GetEnvironmentVariable('Path','User')
  if (($path -split ';') -notcontains $dir) { [Environment]::SetEnvironmentVariable('Path',"$dir;$path",'User') }
  $env:Path = "$dir;$env:Path"
  Write-Output 'Installed. Run xcsync to start.'
} finally {
  Remove-Item -Force -ErrorAction SilentlyContinue $tmp
}
