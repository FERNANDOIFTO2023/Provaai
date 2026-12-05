param([string]$Server = 'https://provaai.vercel.app')

$ErrorActionPreference = 'Stop'
$uri = [Uri]$Server
if ($uri.Scheme -ne 'https' -or $uri.UserInfo -or $uri.Query -or $uri.Fragment) {
    throw 'Informe a URL HTTPS do Provaai, sem credenciais ou parâmetros.'
}
$stateDir = Join-Path $env:LOCALAPPDATA 'Provaai/ollama'
New-Item -ItemType Directory -Path $stateDir -Force | Out-Null
$configPath = Join-Path $stateDir 'worker.json'
if (Test-Path -LiteralPath $configPath) {
    throw "Já existe uma configuração em $configPath. Ela foi preservada."
}
# Acesso apenas à conta atual e ao sistema; nenhum segredo é gravado no repositório.
$identity = [Security.Principal.WindowsIdentity]::GetCurrent().Name
& icacls.exe $stateDir /inheritance:r /grant:r "${identity}:(OI)(CI)F" 'SYSTEM:(OI)(CI)F' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Não foi possível restringir a pasta privada.' }
$bytes = New-Object byte[] 48
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
$token = [Convert]::ToBase64String($bytes)
@{server=$Server.TrimEnd('/'); model='qwen3:4b'; token=$token} | ConvertTo-Json | Set-Content -LiteralPath $configPath -Encoding UTF8
@('OLLAMA_ENABLED=true', 'OLLAMA_MODEL=qwen3:4b', "OLLAMA_WORKER_TOKEN=$token") | Set-Content -LiteralPath (Join-Path $stateDir 'server.env') -Encoding UTF8
Write-Output "Configuração privada criada em $stateDir. Cadastre server.env no ambiente do servidor após publicar a integração. Não envie esse arquivo ao GitHub."
