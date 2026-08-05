@echo off
title Build Usermode
color 0C

echo ========================================
echo      BUILD USERMODE.EXE
echo ========================================
echo.

cd usermode

:: Try to find Visual Studio
set "VSWHERE=%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe"

if not exist "%VSWHERE%" (
    echo [ERROR] Visual Studio not found!
    echo.
    echo Please install Visual Studio 2022 with C++ Desktop Development
    echo Download: https://visualstudio.microsoft.com/vs/community/
    echo.
    pause
    exit /b 1
)

echo Finding Visual Studio installation...
for /f "usebackq tokens=*" %%i in (`"%VSWHERE%" -latest -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do (
    set "VSINSTALLPATH=%%i"
)

if not defined VSINSTALLPATH (
    echo [ERROR] Visual Studio with C++ tools not found!
    echo.
    echo Please install Visual Studio 2022 with:
    echo - Desktop development with C++
    echo.
    pause
    exit /b 1
)

echo Found Visual Studio at: %VSINSTALLPATH%
echo.

:: Initialize Visual Studio environment
call "%VSINSTALLPATH%\Common7\Tools\VsDevCmd.bat" -arch=x64 -host_arch=x64

echo.
echo Building usermode.exe...
echo.

msbuild cs2_webradar.sln /p:Configuration=Release /p:Platform=x64 /m /v:minimal

if errorlevel 1 (
    echo.
    echo [ERROR] Build failed!
    echo.
    echo Common issues:
    echo - Missing C++ build tools
    echo - Missing Windows SDK
    echo - Syntax errors in code
    echo.
    cd ..
    pause
    exit /b 1
)

cd ..

echo.
echo ========================================
echo     BUILD COMPLETED!
echo ========================================
echo.
echo usermode.exe location:
echo usermode\release\usermode.exe
echo.
echo You can now launch Foresight!
echo.
pause
