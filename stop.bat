@echo off
setlocal EnableExtensions
title Natural Bazar - Stop
cd /d "%~dp0"

echo ============================================
echo   Natural Bazar - stopping store
echo ============================================
echo.

REM Stop whatever is listening on the store ports (3000 frontend, 8000 backend),
REM plus the two titled server windows started by start.bat.
for %%P in (3000 8000) do (
  set "FOUND="
  for /f "tokens=5" %%A in ('netstat -ano ^| findstr /R /C:":%%P .*LISTENING"') do (
    if not "%%A"=="0" (
      echo Stopping process %%A on port %%P ...
      taskkill /PID %%A /T /F >nul 2>nul
      set "FOUND=1"
    )
  )
)

taskkill /FI "WINDOWTITLE eq Natural Bazar Backend*" /T /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq Natural Bazar Frontend*" /T /F >nul 2>nul

timeout /t 2 /nobreak >nul

set "STILL="
netstat -ano | findstr /R /C:":3000 .*LISTENING" >nul 2>nul && set "STILL=3000"
netstat -ano | findstr /R /C:":8000 .*LISTENING" >nul 2>nul && set "STILL=%STILL% 8000"

echo.
if defined STILL (
  echo [note] Something is still listening on:%STILL%
  echo It may be another app, not Natural Bazar. Check the server windows.
) else (
  echo Done. Frontend and backend are stopped.
  echo Your database and settings are safe - start again any time with start.bat
)
echo.
timeout /t 4 /nobreak >nul
endlocal
