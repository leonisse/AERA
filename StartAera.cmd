@echo off
setlocal
title AERA
cd /d "%~dp0"

set "PHP_BIN="
where php >nul 2>nul
if not errorlevel 1 set "PHP_BIN=php"
if not defined PHP_BIN if exist "%~dp0php\php.exe" set "PHP_BIN=%~dp0php\php.exe"
if not defined PHP_BIN if exist "C:\xampp\php\php.exe" set "PHP_BIN=C:\xampp\php\php.exe"
if not defined PHP_BIN if exist "C:\laragon\bin\php\php.exe" set "PHP_BIN=C:\laragon\bin\php\php.exe"

if not defined PHP_BIN (
  echo.
  echo  AERA needs PHP 8.1 or newer, and it was not found on this computer.
  echo  Install XAMPP or PHP, add PHP to PATH, or upload AERA to your PHP host.
  echo.
  pause
  exit /b 1
)

start "" http://127.0.0.1:4317/
echo Starting AERA with PHP. Keep this window open while you use it.
echo.
"%PHP_BIN%" -S 127.0.0.1:4317 router.php
echo.
echo AERA stopped.
pause
