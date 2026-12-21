@echo off
setlocal
pushd "%~dp0" || exit /b 1
powershell.exe -NoLogo -NoProfile -File "scripts\atalhos.ps1" -Acao Demonstrar
set "resultado=%errorlevel%"
popd
pause
exit /b %resultado%
