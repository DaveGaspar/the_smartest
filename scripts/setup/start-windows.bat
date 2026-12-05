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

if "%TUNNEL%"=="1" call :ensure_cloudflared

if defined OPEN start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:%PORT%/"

call npm start
goto :eof

:ensure_cloudflared
where cloudflared >nul 2>nul && exit /b
where winget >nul 2>nul || (echo winget is not available, so cloudflared was not installed. Players will need the Wi-Fi.& exit /b)
echo Installing cloudflared so players on other networks can join (skip with --no-tunnel)...
winget install --id Cloudflare.cloudflared --exact --accept-package-agreements --accept-source-agreements
rem The installer adds cloudflared to the system PATH; reload it so this window finds it too.
for /f "tokens=2,*" %%a in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path 2^>nul') do set "MACHINE_PATH=%%b"
for /f "tokens=2,*" %%a in ('reg query "HKCU\Environment" /v Path 2^>nul') do set "USER_PATH=%%b"
call set "PATH=%PATH%;%MACHINE_PATH%;%USER_PATH%"
exit /b

:error
echo.
echo Build failed. Run scripts\setup\setup-windows.bat first.
pause
exit /b 1
