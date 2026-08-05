@echo off
title Foresight - Portable Setup
color 0B

echo ========================================
echo      FORESIGHT PORTABLE SETUP
echo ========================================
echo.
echo This will download a portable Node.js
echo and set up everything to work without
echo installing Node.js system-wide.
echo.
echo ========================================
echo.

:: Check if already set up
if exist "node-portable\node.exe" (
    echo [INFO] Portable Node.js already exists!
    echo.
    choice /C YN /M "Do you want to re-download"
    if errorlevel 2 goto :install_deps
    echo.
)

:: Create directory
if not exist "node-portable" mkdir node-portable

echo [1/3] Downloading portable Node.js v20.x LTS...
echo.

:: Download Node.js portable (Windows x64)
curl -L -o node-portable\node.zip https://nodejs.org/dist/v20.15.0/node-v20.15.0-win-x64.zip

if not exist "node-portable\node.zip" (
    echo [ERROR] Failed to download Node.js!
    echo Please check your internet connection.
    pause
    exit /b 1
)

echo.
echo [2/3] Extracting Node.js...
echo.

:: Extract using PowerShell
powershell -Command "Expand-Archive -Path 'node-portable\node.zip' -DestinationPath 'node-portable\temp' -Force"

:: Move files to root
xcopy /E /I /Y "node-portable\temp\node-v20.15.0-win-x64\*" "node-portable\"
rmdir /S /Q "node-portable\temp"
del /Q "node-portable\node.zip"

echo.
echo [3/3] Installing webapp dependencies...
echo.

:install_deps
cd webapp

if not exist "package.json" (
    echo [ERROR] webapp/package.json not found!
    cd ..
    pause
    exit /b 1
)

:: Use portable npm
..\node-portable\npm.cmd install

if errorlevel 1 (
    echo.
    echo [WARNING] Some packages failed to install.
    echo This might still work, continuing...
    echo.
)

:: Run audit fix
..\node-portable\npm.cmd audit fix

cd ..

echo.
echo ========================================
echo     SETUP COMPLETED SUCCESSFULLY!
echo ========================================
echo.
echo You can now use 'launch-foresight-portable.bat'
echo to start Foresight without Node.js installed.
echo.
pause
