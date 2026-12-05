@echo off
rem Start the production server. The server prints the LAN URLs, and the tunnel link once it is up.
rem   start-windows.bat [--open] [--no-tunnel]
rem   --open       also opens the dashboard in the default browser
rem   --no-tunnel  skips the Cloudflare tunnel for players on other networks
setlocal
cd /d "%~dp0..\.."

if not exist "apps\server\dist\index.js" (
  echo Building first ^(npm run build^)...
  call npm run build || goto :error
)

set PORT=3000
if exist ".env" (
  for /f "usebackq tokens=1,* delims==" %%a in (".env") do if /i "%%a"=="PORT" set PORT=%%b
)

set OPEN=
set TUNNEL=1
for %%a in (%*) do (
  if /i "%%~a"=="--open" set OPEN=1
  if /i "%%~a"=="--no-tunnel" set TUNNEL=0
)

if defined OPEN start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:%PORT%/"

call npm start
goto :eof

:error
echo.
echo Build failed. Run scripts\setup\setup-windows.bat first.
pause
exit /b 1
