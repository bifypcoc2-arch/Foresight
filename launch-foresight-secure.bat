@echo off
title Foresight Launcher (With Auth)
color 0A

echo ========================================
echo     FORESIGHT LAUNCHER (SECURE)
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

:: Check if tokens.json exists
if not exist "webapp\tokens.json" (
    echo [WARNING] No tokens found!
    echo.
    echo You need to generate tokens for your friends.
    echo Run 'manage-tokens.bat' to create tokens.
    echo.
    choice /C YN /M "Continue without tokens (localhost only)"
    if errorlevel 2 (
        echo.
        echo Run 'manage-tokens.bat' first.
        pause
        exit /b 0
    )
    echo [] > "webapp\tokens.json"
)

echo Starting components...
echo.

:: Start usermode.exe in a new window
echo [1/3] Launching usermode.exe...
start "Foresight - Memory Reader" "usermode\release\usermode.exe"

:: Wait 2 seconds for usermode to initialize
timeout /t 2 /nobreak >nul

:: Start the web server with authentication
echo [2/3] Starting secure web server...
cd webapp

:: Check if node_modules exists
if not exist "node_modules" (
    echo [WARNING] Dependencies not installed!
    echo Installing now...
    echo.
    ..\node-portable\npm.cmd install
    echo.
)

:: Check if cookie-parser is installed
if not exist "node_modules\cookie-parser" (
    echo [INFO] Installing authentication dependencies...
    ..\node-portable\npm.cmd install cookie-parser
    echo.
)

cd ..

:: Start authenticated server
start "Foresight - Secure Server" cmd /k "node-portable\node.exe webapp\production-server-auth.js"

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
echo 🔐 Token authentication is ENABLED
echo.
echo Components running:
echo   - Memory Reader (usermode.exe)
echo   - Secure Web Server (localhost:3000)
echo   - Browser interface
echo.
echo To manage tokens:
echo   Run 'manage-tokens.bat'
echo.
echo To generate tokens for friends:
echo   1. Run 'manage-tokens.bat'
echo   2. Choose [1] Generate new token
echo   3. Share the token with your friend
echo.
echo Press any key to close this launcher...
echo (Other windows will continue running)
pause >nul
