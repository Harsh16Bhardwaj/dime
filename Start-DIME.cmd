@echo off
setlocal
cd /d "%~dp0"
where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.12 or newer, then run this launcher again.
  pause
  exit /b 1
)
if not exist "node_modules\@flagsmith\flagsmith\package.json" (
  echo Installing DIME dependencies...
  call npm.cmd ci
  if errorlevel 1 (
    echo Dependency installation failed. See the error above.
    pause
    exit /b 1
  )
)
echo Opening DIME at http://127.0.0.1:5183/
echo Keep this window open while viewing the app. Press Ctrl+C to stop.
call npm.cmd run dev:game
if errorlevel 1 pause
endlocal
