@echo off
setlocal
cd /d "%~dp0"
set "COMPOSE_PROJECT_NAME=agendaclin-local"
set "APP_PORT=18081"
set "APP_BIND=127.0.0.1"
docker info >nul 2>&1
if errorlevel 1 (
 echo Abra o Docker Desktop e aguarde o motor Linux iniciar.
 pause
 exit /b 1
)
if not exist .env (
 docker volume inspect agendaclin-local_mysql-data >nul 2>&1
 if not errorlevel 1 (
  echo Banco existente. Recupere o arquivo .env original.
  pause
  exit /b 1
 )
 powershell.exe -NoProfile -Command "$rng=[Security.Cryptography.RandomNumberGenerator]::Create(); function NovaSenha { $bytes=New-Object byte[] 24; $rng.GetBytes($bytes); [BitConverter]::ToString($bytes).Replace('-','') }; @(('MYSQL_PASSWORD='+(NovaSenha)),('ADMIN_PASSWORD='+(NovaSenha)),'ADMIN_LOGIN=admin','APP_ENVIRONMENT=Development','SWAGGER_ENABLED=false','APP_BIND=127.0.0.1','APP_PORT=18081') | Set-Content -Encoding ASCII -Path .env -ErrorAction Stop"
 if errorlevel 1 goto falha
)
set "APP_ENVIRONMENT=Development"
docker stop agendaclin-demo >nul 2>&1
docker compose up -d --build
if errorlevel 1 goto falha
powershell.exe -NoProfile -Command "foreach($i in 1..60){try{if((Invoke-RestMethod http://127.0.0.1:18081/health -TimeoutSec 3) -eq 'Healthy'){exit 0}}catch{}; Start-Sleep 2}; exit 1"
if errorlevel 1 goto falha
echo Usuario: admin
echo Senha local para copiar. Nao compartilhe esta janela.
findstr /b "ADMIN_PASSWORD=" .env
start "" "http://127.0.0.1:18081"
pause
exit /b 0
:falha
echo Falha ao iniciar. Confira a internet, o Docker e a porta 18081.
docker compose ps
pause
exit /b 1
