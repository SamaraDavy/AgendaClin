@echo off
setlocal
cd /d "%~dp0"
set "COMPOSE_PROJECT_NAME=agendaclin-local"
set "APP_PORT=18081"
set "APP_BIND=127.0.0.1"
echo ATENCAO: este link torna o login publico. Use SOMENTE dados ficticios.
echo Feche a janela de senhas antes de compartilhar a tela.
choice /C SN /M "Publicar temporariamente pela Cloudflare"
if errorlevel 2 exit /b
if not exist .env (
 echo Execute Iniciar.cmd primeiro.
 pause
 exit /b 1
)
set "APP_ENVIRONMENT=Production"
docker compose up -d --no-build || goto fim
echo Copie apenas o link https://...trycloudflare.com para a demonstracao.
echo Para encerrar use Parar.cmd.
docker run --rm --name agendaclin-demo --network agendaclin-local_default cloudflare/cloudflared:latest tunnel --no-autoupdate --url http://api:8080
:fim
pause
