@echo off
title Foresight - Network Sharing Setup
color 0E

echo ========================================
echo   FORESIGHT - NETWORK SHARING SETUP
echo ========================================
echo.
echo This will configure Foresight to be
echo accessible from other devices on your
echo network or over the internet.
echo.
echo ========================================
echo.

:: Get user's local IP
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do (
    set LOCAL_IP=%%a
    goto :got_local_ip
)
:got_local_ip
set LOCAL_IP=%LOCAL_IP:~1%

echo [DETECTED] Your local IP: %LOCAL_IP%
echo.

:: Ask for sharing mode
echo Choose sharing mode:
echo.
echo [1] Local Network Only (LAN/WiFi)
echo     - Friends on same network can connect
echo     - Use your local IP: %LOCAL_IP%
echo.
echo [2] Internet Sharing (Port Forwarding Required)
echo     - Anyone with your public IP can connect
echo     - Requires router configuration
echo.
choice /C 12 /N /M "Select mode [1 or 2]: "
set SHARE_MODE=%errorlevel%

echo.

if %SHARE_MODE%==1 (
    :: Local network mode
    echo ========================================
    echo      LOCAL NETWORK MODE
    echo ========================================
    echo.

    :: Create config for usermode
    if not exist "usermode\release" mkdir "usermode\release"

    echo Creating config.json for usermode...
    (
        echo {
        echo     "m_use_localhost": false,
        echo     "m_local_ip": "%LOCAL_IP%",
        echo     "m_public_ip": "0.0.0.0",
        echo     "debug": false
        echo }
    ) > "usermode\release\config.json"

    echo.
    echo [SUCCESS] Configuration created!
    echo.
    echo ========================================
    echo   SHARE THIS INFO WITH YOUR FRIENDS:
    echo ========================================
    echo.
    echo URL: http://%LOCAL_IP%:3000
    echo.
    echo They need to:
    echo 1. Be on the same WiFi/LAN network as you
    echo 2. Open browser and go to: http://%LOCAL_IP%:3000
    echo.
    echo ========================================

) else (
    :: Internet sharing mode
    echo ========================================
    echo      INTERNET SHARING MODE
    echo ========================================
    echo.
    echo Detecting your public IP...

    :: Get public IP using curl
    for /f %%i in ('curl -s https://api.ipify.org') do set PUBLIC_IP=%%i

    if "%PUBLIC_IP%"=="" (
        echo [WARNING] Could not auto-detect public IP.
        set /p PUBLIC_IP="Enter your public IP manually: "
    ) else (
        echo [DETECTED] Your public IP: %PUBLIC_IP%
    )

    echo.

    :: Create config for usermode
    if not exist "usermode\release" mkdir "usermode\release"

    echo Creating config.json for usermode...
    (
        echo {
        echo     "m_use_localhost": false,
        echo     "m_local_ip": "%LOCAL_IP%",
        echo     "m_public_ip": "%PUBLIC_IP%",
        echo     "debug": false
        echo }
    ) > "usermode\release\config.json"

    echo.
    echo [SUCCESS] Configuration created!
    echo.
    echo ========================================
    echo   PORT FORWARDING REQUIRED!
    echo ========================================
    echo.
    echo You MUST configure your router to forward:
    echo   - Port 3000 (HTTP Web Interface)
    echo   - Port 22006 (WebSocket Data)
    echo.
    echo How to set up port forwarding:
    echo.
    echo 1. Open your router admin panel
    echo    Usually: http://192.168.1.1 or http://192.168.0.1
    echo.
    echo 2. Find "Port Forwarding" section
    echo    (May be under Advanced/NAT/Virtual Server)
    echo.
    echo 3. Add these rules:
    echo    - External Port: 3000    Internal Port: 3000    IP: %LOCAL_IP%
    echo    - External Port: 22006   Internal Port: 22006   IP: %LOCAL_IP%
    echo.
    echo 4. Save and restart router if needed
    echo.
    echo ========================================
    echo   SHARE THIS INFO WITH YOUR FRIENDS:
    echo ========================================
    echo.
    echo URL: http://%PUBLIC_IP%:3000
    echo.
    echo They can connect from anywhere!
    echo (As long as your PC and Foresight are running)
    echo.
    echo ========================================
    echo.
    echo [SECURITY WARNING]
    echo Only share this with people you trust!
    echo Anyone with this URL can see your game data.
    echo.
    echo Consider using a VPN or firewall rules to
    echo restrict access to specific IP addresses.
    echo ========================================
)

echo.
echo.
echo Configuration saved to:
echo   usermode\release\config.json
echo.
echo Now you can run Foresight normally with:
echo   launch-foresight.bat
echo   or
echo   launch-foresight-portable.bat
echo.
pause
