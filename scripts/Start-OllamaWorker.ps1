param([switch]$Foreground)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$stateDir = Join-Path $env:LOCALAPPDATA 'Provaai/ollama'
$configPath = Join-Path $stateDir 'worker.json'
$pythonExe = Join-Path $projectRoot '.venv/Scripts/python.exe'
$workerScript = Join-Path $PSScriptRoot 'ollama-worker.py'
$logPath = Join-Path $stateDir 'worker.log'

if (!(Test-Path -LiteralPath $configPath)) {
    throw 'Configure primeiro o conector conforme docs/OLLAMA-LOCAL.md.'
}
if (!(Test-Path -LiteralPath $pythonExe)) {
    throw 'Crie o ambiente Python .venv descrito no guia técnico.'
}
Invoke-RestMethod 'http://127.0.0.1:11434/api/version' -TimeoutSec 5 | Out-Null
if ($Foreground) {
    & $pythonExe $workerScript --config $configPath
    exit $LASTEXITCODE
}
$workerArguments = @(('"' + $workerScript + '"'), '--config', ('"' + $configPath + '"'), '--log', ('"' + $logPath + '"'))
$process = Start-Process -FilePath $pythonExe -ArgumentList $workerArguments -WindowStyle Hidden -PassThru
if ($process.WaitForExit(2000)) {
    throw "O conector encerrou. Confira a publicação, o token e o registro em $logPath."
}
Write-Output "Conector iniciado (processo $($process.Id)). Registro: $logPath"
