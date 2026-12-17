# Ставит последнюю версию Kunzite для Windows:
#   irm https://raw.githubusercontent.com/oleksandrhaiu/Me/main/install.ps1 | iex
& {
  $ErrorActionPreference = 'Stop'
  # Без полосы загрузки старый PowerShell качает в разы быстрее.
  $ProgressPreference = 'SilentlyContinue'
  $setup = Join-Path $env:TEMP 'Kunzite-Setup.exe'

  Write-Host 'Скачиваю Kunzite…'
  Invoke-WebRequest -UseBasicParsing 'https://github.com/oleksandrhaiu/Me/releases/latest/download/Kunzite-Setup.exe' -OutFile $setup
  Get-Process kunzite -ErrorAction SilentlyContinue | Stop-Process -Force
  $code = (Start-Process $setup '/S' -Wait -PassThru).ExitCode
  Remove-Item $setup
  if ($code -ne 0) { throw "Не получилось установить, код $code" }
  Start-Process (Join-Path $env:LOCALAPPDATA 'Kunzite\kunzite.exe')
  Write-Host 'Готово: Kunzite в меню «Пуск»'
}
