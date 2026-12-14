@echo off
setlocal EnableExtensions
chcp 65001 >nul
title VOIC Mobile - Web
cd /d "%~dp0"

echo.
echo  ==============================================================
echo     VOIC Mobile (React Native / Expo) - jalan di browser
echo  ==============================================================
echo.

rem --- 1. Backend Laravel di port 8000 (dibutuhkan API /api/v1) ---
netstat -ano | findstr /r /c:":8000 .*LISTENING" >nul 2>&1
if errorlevel 1 (
    echo [1/2] Menyalakan backend Laravel di http://localhost:8000 ...
    start "VOIC_LARAVEL" /min cmd /k "cd /d "%~dp0backend" && php artisan serve --host=0.0.0.0 --port=8000"
    timeout /t 3 /nobreak >nul
) else (
    echo [1/2] Backend Laravel sudah berjalan di port 8000
)
echo.

rem --- 2. Expo web (Metro) di port 8081 ---
echo [2/2] Menjalankan aplikasi mobile versi web...
cd /d "%~dp0mobile\react-native"
if not exist node_modules (
    echo   [..] Pertama kali: npm install...
    call npm install
)
call npm run web
pause
