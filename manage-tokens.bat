@echo off
title Foresight - Token Generator
color 0B

echo ========================================
echo     FORESIGHT TOKEN GENERATOR
echo ========================================
echo.
echo This tool creates access tokens for your
echo friends to login to Foresight.
echo.
echo ========================================
echo.

:: Check for Node.js (portable or system)
set "NODE_CMD=node"

if exist "node-portable\node.exe" (
    set "NODE_CMD=node-portable\node.exe"
) else (
    where node >nul 2>nul
    if errorlevel 1 (
        echo [ERROR] Node.js not found!
        echo Please run 'setup-portable.bat' first.
        pause
        exit /b 1
    )
)

:: Check if tokens.json exists, create if not
if not exist "webapp\tokens.json" (
    echo Creating tokens.json...
    echo [] > "webapp\tokens.json"
)

echo Choose an option:
echo.
echo [1] Generate new token
echo [2] List all tokens
echo [3] Delete a token
echo [4] Clear all tokens
echo.
choice /C 1234 /N /M "Select option [1-4]: "
set OPTION=%errorlevel%

echo.

if %OPTION%==1 (
    :: Generate new token
    echo ========================================
    echo      GENERATE NEW TOKEN
    echo ========================================
    echo.

    set /p USERNAME="Enter username for this token: "

    if "%USERNAME%"=="" (
        echo [ERROR] Username cannot be empty!
        pause
        exit /b 1
    )

    echo.
    echo Generating token for: %USERNAME%
    echo.

    %NODE_CMD% webapp\scripts\generate-token.js add "%USERNAME%"

    echo.
    pause

) else if %OPTION%==2 (
    :: List tokens
    echo ========================================
    echo      ACTIVE TOKENS
    echo ========================================
    echo.

    %NODE_CMD% webapp\scripts\generate-token.js list

    echo.
    pause

) else if %OPTION%==3 (
    :: Delete token
    echo ========================================
    echo      DELETE TOKEN
    echo ========================================
    echo.

    set /p TOKEN_ID="Enter token or username to delete: "

    if "%TOKEN_ID%"=="" (
        echo [ERROR] Token/username cannot be empty!
        pause
        exit /b 1
    )

    echo.
    %NODE_CMD% webapp\scripts\generate-token.js delete "%TOKEN_ID%"

    echo.
    pause

) else if %OPTION%==4 (
    :: Clear all
    echo ========================================
    echo      CLEAR ALL TOKENS
    echo ========================================
    echo.
    echo [WARNING] This will delete ALL tokens!
    echo.
    choice /C YN /M "Are you sure"

    if errorlevel 2 (
        echo Cancelled.
        pause
        exit /b 0
    )

    echo.
    %NODE_CMD% webapp\scripts\generate-token.js clear

    echo.
    echo [SUCCESS] All tokens cleared!
    pause
)
