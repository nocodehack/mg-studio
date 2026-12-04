@echo off
cd /d "%~dp0"
title MG Studio
where node >nul 2>nul || (echo MG Studio needs Node.js 22 or newer: https://nodejs.org & start "" https://nodejs.org & pause & exit /b 1)
start "" /min cmd /c "timeout /t 3 /nobreak >nul & start http://127.0.0.1:4400"
echo MG Studio is running on http://127.0.0.1:4400 - keep this window open. Close it to stop MG Studio.
node server.mjs --port 4400
pause
