# Installs the latest Gloria for Windows:
#   irm https://raw.githubusercontent.com/oleksandrhaiu/gloria/main/install.ps1 | iex
& {
  $ErrorActionPreference = 'Stop'
  # Without the progress bar old PowerShell downloads several times faster.
  $ProgressPreference = 'SilentlyContinue'
  $setup = Join-Path $env:TEMP 'Gloria-Setup.exe'

  Write-Host 'Downloading Gloria...'
  Invoke-WebRequest -UseBasicParsing 'https://github.com/oleksandrhaiu/gloria/releases/latest/download/Gloria-Setup.exe' -OutFile $setup
  Get-Process gloria, kunzite -ErrorAction SilentlyContinue | Stop-Process -Force
  # Before 0.5.0 the app was called Kunzite.
  $old = Join-Path $env:LOCALAPPDATA 'Kunzite\uninstall.exe'
  if (Test-Path $old) { Start-Process $old '/S' -Wait }
  $code = (Start-Process $setup '/S' -Wait -PassThru).ExitCode
  Remove-Item $setup
  if ($code -ne 0) { throw "Installation failed, code $code" }
  Start-Process (Join-Path $env:LOCALAPPDATA 'Gloria\gloria.exe')
  Write-Host 'Done: Gloria is in the Start menu'
}
