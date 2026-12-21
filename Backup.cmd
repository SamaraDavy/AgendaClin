@echo off
setlocal
cd /d "%~dp0"
set "COMPOSE_PROJECT_NAME=agendaclin-local"
set "APP_PORT=18081"
set "APP_BIND=127.0.0.1"
if not exist backups mkdir backups
for /f %%D in ('powershell.exe -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmmss"') do set "arquivo=backups\agenda-%%D.sql"
docker compose exec -T db sh -c "MYSQL_PWD=$MYSQL_PASSWORD mysqldump -u agenda --no-tablespaces --single-transaction --set-gtid-purged=OFF agenda_clinica" > "%arquivo%.partial"
if errorlevel 1 goto falha
move /-Y "%arquivo%.partial" "%arquivo%" || goto falha
echo Backup salvo em %arquivo%
pause
exit /b 0
:falha
echo Backup incompleto. Verifique se o banco esta ligado.
pause
exit /b 1
