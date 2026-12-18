@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Teste de nota fiscal - Horus
echo.
echo  ============================================================
echo   TESTE DE NOTA FISCAL (ambiente de TESTES do governo)
echo   Nao emite nota de verdade. O certificado nao sai do seu
echo   computador e a senha nao aparece na tela.
echo  ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Falta instalar o Node.js ^(programa gratuito, so uma vez^).
  echo Vou abrir a pagina: baixe a versao "LTS", instale com "Proximo"
  echo ate o fim e depois abra este atalho de novo.
  start "" https://nodejs.org/pt
  pause
  exit /b 1
)

if not exist node_modules (
  echo Preparando pela primeira vez ^(precisa de internet, leva 1 minuto^)...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo Nao consegui preparar. Tire uma foto desta tela e me mande.
    pause
    exit /b 1
  )
)

set "PFX=%~1"
if not defined PFX (
  for %%f in (*.pfx *.p12) do if not defined PFX set "PFX=%%f"
)
if not defined PFX (
  echo.
  echo Nao achei o certificado. Voce pode:
  echo   - copiar o arquivo .pfx para ESTA pasta e abrir o atalho de novo, ou
  echo   - arrastar o arquivo .pfx para cima do atalho INICIAR-TESTE, ou
  echo   - digitar o caminho completo do arquivo abaixo.
  set /p PFX=Caminho do certificado:
)
set "PFX=%PFX:"=%"
if not exist "%PFX%" (
  echo Arquivo nao encontrado: %PFX%
  pause
  exit /b 1
)

echo.
node enviar.mjs dados-teste.json "%PFX%"
echo.
echo  ------------------------------------------------------------
echo   Se apareceu "Resposta do governo", abra o arquivo
echo   resultado.txt desta pasta e me mande o texto dele.
echo   NAO mande o certificado, a senha nem esta pasta inteira.
echo  ------------------------------------------------------------
pause
