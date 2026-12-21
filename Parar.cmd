@echo off
cd /d "%~dp0"
set "COMPOSE_PROJECT_NAME=agendaclin-local"
set "APP_PORT=18081"
set "APP_BIND=127.0.0.1"
docker stop agendaclin-demo >nul 2>&1
docker compose stop
pause
