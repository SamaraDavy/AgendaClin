param(
    [Parameter(Mandatory)][ValidateSet('Iniciar','Parar','Backup','Demonstrar')][string]$Acao,
    [switch]$SemNavegador,
    [ValidatePattern('^[a-z0-9][a-z0-9-]*$')][string]$Projeto = 'agendaclin-local',
    [switch]$SemBuild
)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
$env:COMPOSE_PROJECT_NAME = $Projeto
$env:APP_PORT = '18081'
$env:APP_BIND = '127.0.0.1'
$env:SWAGGER_ENABLED = 'false'
$local = 'http://127.0.0.1:18081'
$tunnel = 'agendaclin-demo'

function Invoke-Compose {
    & docker compose @args
    if ($LASTEXITCODE -ne 0) { throw 'Falha no Docker Compose. Confira as mensagens acima.' }
}

function Stop-Demo {
    $names = docker ps -a --filter 'label=agendaclin.tunel=sim' --filter "name=^/$tunnel$" --format '{{.Names}}'
    if ($LASTEXITCODE -ne 0) { throw 'Nao foi possivel verificar o tunel.' }
    if ($names -contains $tunnel) {
        docker rm -f $tunnel | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Confira o tunel no Docker Desktop.' }
    }
}

function New-Secret {
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $bytes = New-Object byte[] 24
        $rng.GetBytes($bytes)
        return [BitConverter]::ToString($bytes).Replace('-','')
    } finally { $rng.Dispose() }
}

function Test-Agenda([string]$url) {
    try {
        $health = Invoke-RestMethod "$url/health" -TimeoutSec 5 -MaximumRedirection 0
        if ($health -ne 'Healthy') { return $false }
        $page = Invoke-WebRequest "$url/" -UseBasicParsing -TimeoutSec 5 -MaximumRedirection 0
        return ($page.Content -match 'id="login-form"' -and $page.Content -match '/login.js')
    } catch { return $false }
}

function Wait-Agenda {
    for ($i = 0; $i -lt 60; $i++) {
        if (Test-Agenda $local) { return }
        Start-Sleep 2
    }
    throw 'Verifique a porta 18081 e os logs do Docker.'
}

function Save-Backup {
    New-Item -ItemType Directory -Force -Path backups | Out-Null
    $name = 'agenda-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '.sql'
    $target = Join-Path (Resolve-Path backups).Path $name
    $temp = "/tmp/$name"
    try {
        # Mantem os bytes do dump intactos inclusive no Windows PowerShell 5.1.
        Invoke-Compose exec -T db sh -ec ('umask 077; MYSQL_PWD=$MYSQL_PASSWORD mysqldump --no-tablespaces --single-transaction --set-gtid-purged=OFF --user=$MYSQL_USER $MYSQL_DATABASE > ' + $temp)
        Invoke-Compose cp "db:$temp" "$target.partial"
        if (!(Select-String -LiteralPath "$target.partial" -Pattern '^-- Dump completed' -Quiet)) {
            throw 'Dump incompleto.'
        }
        Move-Item -LiteralPath "$target.partial" -Destination $target
        Write-Host "Backup salvo em $target"
    } finally {
        docker compose exec -T db rm -f $temp | Out-Null
    }
}

function Start-Demo {
    $image = 'cloudflare/cloudflared:latest'
    docker pull $image
    if ($LASTEXITCODE -ne 0) { throw 'Nao foi possivel baixar o cliente da Cloudflare.' }
    $id = docker run --detach --label agendaclin.tunel=sim --name $tunnel --network "${Projeto}_default" $image tunnel --no-autoupdate --url http://api:8080
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao iniciar o tunel. Execute Parar.cmd.' }
    try {
        for ($i = 0; $i -lt 45; $i++) {
            Start-Sleep -Seconds 2
            $running = docker inspect --format '{{.State.Running}}' $id
            if ($running -ne 'true') {
                docker logs --tail 5 $id
                throw 'A Cloudflare encerrou o tunel. Confira a conexao e o firewall.'
            }
            # cloudflared registra o endereco em stderr.
            $previous = $ErrorActionPreference
            try {
                $ErrorActionPreference = 'Continue'
                $logs = docker logs $id 2>&1 | Out-String
            } finally { $ErrorActionPreference = $previous }
            if ($logs -match 'https://[a-z0-9-]+\.trycloudflare\.com\b') {
                $url = $Matches[0]
                if (Test-Agenda $url) {
                    Write-Host "Link verificado: $url"
                    Read-Host 'Pressione Enter para desligar o link e retornar ao modo local' | Out-Null
                    return
                }
            }
        }
        throw 'O endereco publico nao respondeu com a pagina de login e a verificacao de saude.'
    } finally {
        if (docker ps -aq --filter "id=$id") {
            docker rm -f $id | Out-Null
            if ($LASTEXITCODE -ne 0) { throw 'Verifique se o tunel foi encerrado no Docker Desktop.' }
        }
    }
}

try {
    docker info | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Abra o Docker Desktop e aguarde o motor Linux iniciar.' }
    if ($Acao -eq 'Parar') {
        if (Test-Path .env) { Invoke-Compose stop }
        else {
            $ids = docker ps --filter "label=com.docker.compose.project=$Projeto" -q
            if ($ids) { docker stop $ids; if ($LASTEXITCODE -ne 0) { throw 'Falha ao parar.' } }
        }
        Stop-Demo
        exit 0
    }
    if (!(Test-Path .env)) {
        if ($Acao -ne 'Iniciar') { throw 'Execute Iniciar.cmd primeiro.' }
        $volumes = docker volume ls -q
        if ($LASTEXITCODE -ne 0 -or $volumes -contains "${Projeto}_mysql-data") {
            throw 'Confira o Docker e recupere o .env original se ja existe um banco.'
        }
        @("MYSQL_PASSWORD=$(New-Secret)", "ADMIN_PASSWORD=$(New-Secret)", 'ADMIN_LOGIN=admin',
          'APP_ENVIRONMENT=Development','SWAGGER_ENABLED=false','APP_BIND=127.0.0.1','APP_PORT=18081') |
            Out-File -FilePath .env -Encoding ascii -NoClobber
    }
    if ($Acao -eq 'Backup') { Save-Backup; exit 0 }
    if ($Acao -eq 'Demonstrar') {
        Write-Host 'ATENCAO: a aplicacao e o mesmo banco ficarao acessiveis pelo login publico. Use somente dados ficticios.'
        if ((Read-Host 'Digite SIM para publicar temporariamente') -cne 'SIM') { exit 0 }
    }
    Stop-Demo
    $env:APP_ENVIRONMENT = 'Development'
    if ($Acao -eq 'Demonstrar') {
        $env:APP_ENVIRONMENT = 'Production'
        try {
            Invoke-Compose up -d --no-build
            Wait-Agenda
            Start-Demo
        } finally {
            $env:APP_ENVIRONMENT = 'Development'
            # Parar.cmd pode ter desligado o projeto durante a demonstracao.
            if (docker compose ps --status running -q api) {
                Invoke-Compose up -d --no-build
                Wait-Agenda
            }
        }
    } else {
        if ($SemBuild) { Invoke-Compose up -d --no-build } else { Invoke-Compose up -d --build }
        Wait-Agenda
        Write-Host "AgendaClin pronto em $local"
        if (!$SemNavegador) {
            Write-Host 'Credenciais iniciais locais. Nao compartilhe esta janela.'
            Get-Content .env | Where-Object { $_ -match '^ADMIN_(LOGIN|PASSWORD)=' }
            Start-Process $local
        }
    }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
