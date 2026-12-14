[CmdletBinding()]
param([ValidateRange(1,65535)][int]$Port = 8000, [switch]$Refresh)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

function Invoke-CheckedProcess {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed with exit code $LASTEXITCODE" }
}

$Python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $Python)) {
    Invoke-CheckedProcess 'py' @('-3.11','-m','venv','.venv')
}
$Lock = '.venv\aapda-runtime.sha256'
$Hash = (Get-FileHash -LiteralPath 'requirements.txt').Hash
if ($Refresh -or !(Test-Path -LiteralPath $Lock) -or (Get-Content -LiteralPath $Lock) -ne $Hash) {
    Invoke-CheckedProcess $Python @('-m','pip','install','--only-binary=:all:','-r','requirements.txt')
    Invoke-CheckedProcess $Python @('-m','pip','check')
    Set-Content -LiteralPath $Lock -Value $Hash
}
$NodeLock = 'node_modules\.aapda-lock'
$NodeHash = (Get-FileHash -LiteralPath 'package-lock.json').Hash
if ($Refresh -or !(Test-Path -LiteralPath $NodeLock) -or (Get-Content -LiteralPath $NodeLock) -ne $NodeHash) {
    Invoke-CheckedProcess 'npm.cmd' @('ci','--no-audit','--no-fund')
    Set-Content -LiteralPath $NodeLock -Value $NodeHash
}
Invoke-CheckedProcess $Python @('scripts/fetch_model.py')
Invoke-CheckedProcess 'npm.cmd' @('run','build')
Invoke-CheckedProcess $Python @('-m','backend.manage','migrate')
Write-Host "Opening the service at http://127.0.0.1:$Port"
Invoke-CheckedProcess $Python @('-m','uvicorn','backend.main:app','--host','127.0.0.1','--port',"$Port",'--no-access-log','--no-proxy-headers')
