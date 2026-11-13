@echo off
rem Start the production server. The server prints the LAN URLs.
rem   start-windows.bat [--open]   --open also opens the dashboard in the default browser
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

if /i "%~1"=="--open" start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:%PORT%/"

call npm start
goto :eof

:error
echo.
echo Build failed. Run scripts\setup\setup-windows.bat first.
pause
exit /b 1
