@echo off
title Foresight Launcher (Portable)
color 0A

echo ========================================
echo     FORESIGHT LAUNCHER (PORTABLE)
echo ========================================
echo.

:: Check if portable Node.js exists
if not exist "node-portable\node.exe" (
    echo [ERROR] Portable Node.js not found!
    echo.
    echo Please run 'setup-portable.bat' first to
    echo download and configure portable Node.js.
    echo.
    pause
    exit /b 1
)

:: Check if webapp directory exists
if not exist "webapp" (
    echo [ERROR] webapp directory not found!
    pause
    exit /b 1
)

:: Check if usermode.exe exists
if not exist "usermode\release\usermode.exe" (
    echo [ERROR] usermode.exe not found!
    echo Please build the usermode project first.
    pause
    exit /b 1
)

echo Starting components...
echo.

:: Start usermode.exe in a new window
echo [1/3] Launching usermode.exe...
start "Foresight - Memory Reader" "usermode\release\usermode.exe"

:: Wait 2 seconds for usermode to initialize
timeout /t 2 /nobreak >nul

:: Start the web server using portable Node.js
echo [2/3] Starting web server...
cd webapp

:: Check if node_modules exists
if not exist "node_modules" (
    echo [WARNING] Dependencies not installed!
    echo Installing now...
    echo.
    ..\node-portable\npm.cmd install
    echo.
)

:: Check if production build exists
if exist "dist" (
    echo [INFO] Using production build
    start "Foresight - Web Server" cmd /k "..\node-portable\node.exe production-server.js"
) else (
    echo [INFO] Using development server
    start "Foresight - Web Server" cmd /k "..\node-portable\npm.cmd run dev"
)

cd ..

:: Wait 3 seconds for server to start
timeout /t 3 /nobreak >nul

:: Open browser
echo [3/3] Opening browser...
start http://localhost:3000

echo.
echo ========================================
echo   Foresight launched successfully!
echo ========================================
echo.
echo Components running:
echo   - Memory Reader (usermode.exe)
echo   - Web Server (localhost:3000)
echo   - Browser interface
echo.
echo Press any key to close this launcher...
echo (Other windows will continue running)
pause >nul
