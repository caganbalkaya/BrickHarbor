@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22 or newer is required for the local package.
  echo You can also play at https://caganbalkaya.github.io/BrickHarbor/
  pause
  exit /b 1
)
if not exist "%~dp0dist\main.js" (
  echo Build first: npm ci --ignore-scripts then npm run build
  pause
  exit /b 1
)
node scripts\serve.mjs --open
if errorlevel 1 pause
