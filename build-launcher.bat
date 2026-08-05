-@echo off
title Building Foresight Launcher
color 0B

echo ========================================
echo    BUILDING FORESIGHT LAUNCHER
echo ========================================
echo.

cd launcher

echo Checking .NET SDK...
dotnet --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] .NET SDK not found!
    echo.
    echo Installing .NET 10 SDK via winget...
    winget install Microsoft.DotNet.SDK.10 --accept-source-agreements --accept-package-agreements
    echo.
    echo Please restart your terminal and run this script again.
    pause
    exit /b 1
)

echo Restoring dependencies...
dotnet restore

if errorlevel 1 (
    echo.
    echo [ERROR] Failed to restore dependencies!
    pause
    exit /b 1
)

echo.
echo Building launcher...
dotnet publish -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:EnableCompressionInSingleFile=true -p:PublishTrimmed=false

if errorlevel 1 (
    echo.
    echo [ERROR] Build failed!
    pause
    exit /b 1
)

echo.
echo Copying launcher to root...
copy /Y "bin\Release\net10.0-windows\win-x64\publish\ForesightLauncher.exe" "..\ForesightLauncher.exe" 2>nul
if not exist "..\ForesightLauncher.exe" (
    echo [WARNING] Trying alternative path...
    copy /Y "bin\Release\net10.0-windows\win-x64\ForesightLauncher.exe" "..\ForesightLauncher.exe" 2>nul
)
if not exist "..\ForesightLauncher.exe" (
    echo [ERROR] Could not find built executable!
    dir /s /b bin\Release\*.exe
    pause
    exit /b 1
)

cd ..

echo.
echo ========================================
echo   BUILD COMPLETED SUCCESSFULLY!
echo ========================================
echo.
echo Launcher created: ForesightLauncher.exe
echo Size: ~45MB (optimized, self-contained)
echo.
echo You can now run ForesightLauncher.exe
echo to manage Foresight with a GUI!
echo.
pause
