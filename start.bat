@echo off
title codingLAB — Learn. Practice. Compile. Master.
cd /d "%~dp0"

if not exist "backend\node_modules" (
  echo Installing backend dependencies...
  call npm --prefix backend install
)
if not exist "runner\node_modules" (
  echo Installing isolated code runner dependencies...
  call npm --prefix runner install
)
if not exist "frontend\node_modules" (
  echo Installing frontend dependencies...
  call npm --prefix frontend install
)
if not exist "frontend\dist\index.html" (
  echo Building codingLAB React frontend...
  call npm --prefix frontend run build
)

echo Starting codingLAB isolated runner at http://127.0.0.1:5055 ...
start "codingLAB Runner" /MIN cmd /c "node runner\server.js"
timeout /t 2 /nobreak >nul

echo Starting codingLAB API & UI at http://127.0.0.1:5000 ...
start "" "http://127.0.0.1:5000"
node backend\server.js
pause
