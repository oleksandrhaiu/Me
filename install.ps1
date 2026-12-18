# Installs the latest Kunzite for Windows:
#   irm https://raw.githubusercontent.com/oleksandrhaiu/Me/main/install.ps1 | iex
& {
  $ErrorActionPreference = 'Stop'
  # Without the progress bar old PowerShell downloads several times faster.
  $ProgressPreference = 'SilentlyContinue'
  $setup = Join-Path $env:TEMP 'Kunzite-Setup.exe'

  Write-Host 'Downloading Kunzite...'
  Invoke-WebRequest -UseBasicParsing 'https://github.com/oleksandrhaiu/Me/releases/latest/download/Kunzite-Setup.exe' -OutFile $setup
  Get-Process kunzite -ErrorAction SilentlyContinue | Stop-Process -Force
  $code = (Start-Process $setup '/S' -Wait -PassThru).ExitCode
  Remove-Item $setup
  if ($code -ne 0) { throw "Installation failed, code $code" }
  Start-Process (Join-Path $env:LOCALAPPDATA 'Kunzite\kunzite.exe')
  Write-Host 'Done: Kunzite is in the Start menu'
}
