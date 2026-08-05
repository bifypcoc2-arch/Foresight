@echo off
title Foresight - Build Production
color 0D

echo ========================================
echo   FORESIGHT - PRODUCTION BUILD
echo ========================================
echo.

:: Check for Node.js (portable or system)
set "NODE_CMD=node"
set "NPM_CMD=npm"

if exist "node-portable\node.exe" (
    echo [INFO] Using portable Node.js
    set "NODE_CMD=%CD%\node-portable\node.exe"
    set "NPM_CMD=%CD%\node-portable\npm.cmd"
) else (
    where node >nul 2>nul
    if errorlevel 1 (
        echo [ERROR] Node.js not found!
        echo Please run 'setup-portable.bat' or install Node.js.
        pause
        exit /b 1
    )
    echo [INFO] Using system Node.js
)

echo.
echo Building optimized production bundle...
echo.

cd webapp

:: Install dependencies if needed
if not exist "node_modules" (
    echo [INFO] Installing dependencies first...
    call "%NPM_CMD%" install
    echo.
)

:: Build production version
echo [BUILD] Running Vite production build...
call "%NPM_CMD%" run build:production

if errorlevel 1 (
    echo.
    echo [ERROR] Build failed!
    cd ..
    pause
    exit /b 1
)

cd ..

echo.
echo ========================================
echo    PRODUCTION BUILD COMPLETED!
echo ========================================
echo.
echo The optimized build is in: webapp\dist
echo.
echo You can now use 'launch-foresight.bat' or
echo 'launch-foresight-portable.bat' to run with
echo the production build for better performance.
echo.
pause
