@echo off
title Second Look
cd /d "%~dp0"
echo Starting Second Look. When it says Ready, open http://localhost:3000
echo Keep this window open while you use the app.
call npm run app
pause
