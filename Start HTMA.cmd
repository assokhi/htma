@echo off
title HTMA
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo HTMA needs Node.js. Get the free installer at https://nodejs.org, install it, then open this file again.
  pause
  exit /b 1
)
node htma\cli.mjs studio --open
pause
