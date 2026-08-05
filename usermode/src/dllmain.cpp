#include "pch.hpp"
#include <format>
#include <thread>
#include <vector>
#include <string>

HWND g_hMainWnd = NULL;
HWND g_hLogRich = NULL;
HWND g_hStatusBar = NULL;
HWND g_hStatusCS2 = NULL;
HWND g_hStatusWS = NULL;
HWND g_hStatusFPS = NULL;
constexpr UINT WM_APP_LOG = WM_APP + 1;
constexpr UINT WM_APP_STATUS = WM_APP + 2;

HFONT g_hFont = NULL;
HFONT g_hFontBold = NULL;
HBRUSH g_hBrushBg = NULL;
HBRUSH g_hBrushDark = NULL;

enum class StatusType { CS2, WEBSOCKET, FPS };

struct StatusInfo {
    StatusType type;
    std::string text;
    int color; // 0=red, 1=yellow, 2=green
};

void UpdateStatus(StatusType type, const std::string& text, int color) {
    if (!g_hMainWnd) return;

    StatusInfo* info = new StatusInfo{ type, text, color };
    PostMessage(g_hMainWnd, WM_APP_STATUS, 0, (LPARAM)info);
}

void LogMessage(const std::string& msg, int type = 1) {
    if (!g_hMainWnd) return;

    static const wchar_t* icons[] = { L"🔹", L"✓", L"⚠", L"✗" };
    static const COLORREF colors[] = { RGB(180, 180, 180), RGB(100, 200, 100), RGB(255, 200, 0), RGB(255, 100, 100) };

    const wchar_t* icon = (type >= 0 && type <= 3) ? icons[type] : icons[0];
    COLORREF color = (type >= 0 && type <= 3) ? colors[type] : colors[0];

    int msgLen = MultiByteToWideChar(CP_UTF8, 0, msg.c_str(), -1, NULL, 0);
    wchar_t* wMsg = new wchar_t[msgLen + 10];
    MultiByteToWideChar(CP_UTF8, 0, msg.c_str(), -1, wMsg, msgLen);

    std::wstring fullMsg = std::wstring(icon) + L" " + wMsg;
    delete[] wMsg;

    struct LogData {
        std::wstring msg;
        COLORREF color;
    };

    LogData* pData = new LogData{ fullMsg, color };
    PostMessage(g_hMainWnd, WM_APP_LOG, 0, (LPARAM)pData);
}

DWORD WINAPI AppLogic(LPVOID) {
    LOG_CLEAR();
    LOG_DEBUG("AppLogic thread started");

    UpdateStatus(StatusType::CS2, "Searching...", 0);
    UpdateStatus(StatusType::WEBSOCKET, "Disconnected", 0);
    UpdateStatus(StatusType::FPS, "0 FPS", 0);

    if (!utils::is_updated()) {
        LogMessage("Radar is not updated! Check LOG for more info.", 3);
        return 0;
    }
    LogMessage("Radar is up to date.");
    LOG_INFO("Radar is up to date.");

    config_data_t config = {};
    int cfgResult = cfg::setup(config);
    if (cfgResult != 0) {
        const char* errs[] = { "", "Couldn't open config.json.", "Failed to parse config.json.", "Failed to deserialize config.json." };
        LogMessage(errs[cfgResult], 3);
        LOG_ERROR("config setup failed with code '%d'", cfgResult);
        return 0;
    }
    log_detail::set_debug_enabled(config.m_debug);
    LOG_INFO("debug logging '%s'", config.m_debug ? "enabled" : "disabled");
    LOG_DEBUG("config loaded (use_localhost='%u', local_ip='%s', public_ip='%s')",
        config.m_use_localhost ? 1 : 0,
        config.m_local_ip.c_str(),
        config.m_public_ip.c_str());

    if (!exc::setup()) { LogMessage("Exception setup failed!", 3); LOG_ERROR("exception setup failed"); return 0; }
    LOG_DEBUG("exception handlers initialized");

    int memStatus;
    bool waitingLog = true;
    do {
        memStatus = m_memory->setup();
        LOG_DEBUG("memory setup status='%d'", memStatus);

        if (memStatus == 1) {
            LogMessage("Anti-cheat detected. Disable it.", 3);
            UpdateStatus(StatusType::CS2, "AC Detected", 0);
            LOG_ERROR("aborting because anti-cheat process was detected");
            return 0;
        }
        if (memStatus == 3) {
            LogMessage("Memory init failed.", 3);
            UpdateStatus(StatusType::CS2, "Init Failed", 0);
            LOG_ERROR("aborting because memory initialization failed");
            return 0;
        }
        if (memStatus == 2) {
            if (waitingLog) {
                LogMessage("Waiting for CS2.exe...");
                UpdateStatus(StatusType::CS2, "Waiting...", 1);
                waitingLog = false;
            }
            std::this_thread::sleep_for(std::chrono::seconds(1));
        }
    } while (memStatus == 2);

    LogMessage("Found CS2.exe, initializing...");
    UpdateStatus(StatusType::CS2, "Initializing...", 1);
    LogMessage("Memory initialization completed.");

    uint32_t interface_attempts = 0;
    while (!i::setup()) {
        interface_attempts++;
        if (waitingLog) {
            LogMessage("Waiting for game load...");
            waitingLog = false;
        }
        std::this_thread::sleep_for(std::chrono::seconds(2));
    }
    LogMessage("Game loaded.");
    UpdateStatus(StatusType::CS2, "Connected", 2);
    LOG_DEBUG("interfaces setup completed after '%u' attempts", interface_attempts + 1);

    if (!schema::setup()) {
        LogMessage("Schema setup failed!", 3);
        UpdateStatus(StatusType::CS2, "Schema Failed", 0);
        LOG_ERROR("schema::setup returned false");
        return 0;
    }
    LogMessage("Schema initialized.");

    WSADATA wsa;
    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) {
        LOG_ERROR("WSAStartup failed");
        return 0;
    }

    auto ipv4 = utils::get_ipv4_address(config);
    if (ipv4.empty()) {
        ipv4 = config.m_local_ip;
        LogMessage(std::format("Failed to get auto-IP. Using config IP: '{}'", ipv4), 2);
        LOG_WARNING("auto IPv4 resolution failed, using config local ip '%s'", ipv4.c_str());
    }

    std::string url = std::format("ws://{}:22006/foresight", ipv4);
    LOG_DEBUG("connecting websocket to '%s'", url.c_str());

    auto ws = easywsclient::WebSocket::from_url(url);
    uint32_t websocket_attempts = 1;

    while (!ws) {
        LogMessage(std::format("Connection failed, retrying..."), 2);
        UpdateStatus(StatusType::WEBSOCKET, "Connecting...", 1);
        LOG_WARNING("websocket connection attempt '%u' failed", websocket_attempts);
        ws = easywsclient::WebSocket::from_url(url);
        websocket_attempts++;
        std::this_thread::sleep_for(std::chrono::seconds(1));
    }
    LogMessage("Connected to websocket.");
    UpdateStatus(StatusType::WEBSOCKET, "Connected", 2);
    LOG_DEBUG("websocket connection established after '%u' attempts", websocket_attempts);

    auto next_update = std::chrono::steady_clock::now();
    auto fps_update = std::chrono::steady_clock::now();
    int frame_count = 0;

    while (true) {
        next_update += std::chrono::milliseconds(50);

        sdk::update();
        bool in_match = f::run();

        if (!in_match)
            f::m_data["m_map"] = "invalid";

        try {
            ws->send(f::m_data.dump());
        }
        catch (...) {}

        ws->poll();

        frame_count++;
        auto now = std::chrono::steady_clock::now();
        auto elapsed = std::chrono::duration_cast<std::chrono::milliseconds>(now - fps_update).count();

        if (elapsed >= 1000) {
            int fps = (int)(frame_count * 1000.0 / elapsed);
            UpdateStatus(StatusType::FPS, std::format("{} FPS", fps), fps >= 15 ? 2 : (fps >= 10 ? 1 : 0));
            frame_count = 0;
            fps_update = now;
        }

        if (next_update > now)
            std::this_thread::sleep_until(next_update);
        else
            next_update = now;
    }

    return 0;
}

LRESULT CALLBACK WndProc(HWND hWnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    switch (msg) {
    case WM_CREATE: {
        // Load RichEdit library
        LoadLibrary(TEXT("Riched20.dll"));

        // Create fonts
        g_hFont = CreateFont(16, 0, 0, 0, FW_NORMAL, FALSE, FALSE, FALSE,
            DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS,
            CLEARTYPE_QUALITY, DEFAULT_PITCH | FF_DONTCARE, TEXT("Segoe UI"));

        g_hFontBold = CreateFont(16, 0, 0, 0, FW_BOLD, FALSE, FALSE, FALSE,
            DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS,
            CLEARTYPE_QUALITY, DEFAULT_PITCH | FF_DONTCARE, TEXT("Segoe UI"));

        // Brushes for dark theme
        g_hBrushBg = CreateSolidBrush(RGB(30, 30, 35));
        g_hBrushDark = CreateSolidBrush(RGB(20, 20, 25));

        // Title
        HWND hTitle = CreateWindow(TEXT("STATIC"), TEXT("CS2 Web Radar"),
            WS_CHILD | WS_VISIBLE | SS_CENTER,
            0, 10, 550, 30, hWnd, NULL, NULL, NULL);
        SendMessage(hTitle, WM_SETFONT, (WPARAM)g_hFontBold, TRUE);

        // Rich Edit for logs
        g_hLogRich = CreateWindowEx(WS_EX_CLIENTEDGE, RICHEDIT_CLASS, TEXT(""),
            WS_CHILD | WS_VISIBLE | WS_VSCROLL | ES_MULTILINE | ES_AUTOVSCROLL | ES_READONLY,
            15, 50, 520, 300, hWnd, (HMENU)1, NULL, NULL);
        SendMessage(g_hLogRich, WM_SETFONT, (WPARAM)g_hFont, TRUE);
        SendMessage(g_hLogRich, EM_SETBKGNDCOLOR, 0, RGB(20, 20, 25));

        // Status bar container
        g_hStatusBar = CreateWindow(TEXT("STATIC"), TEXT(""),
            WS_CHILD | WS_VISIBLE,
            15, 360, 520, 40, hWnd, NULL, NULL, NULL);

        // Status labels
        int statusX = 0;

        CreateWindow(TEXT("STATIC"), TEXT("CS2:"),
            WS_CHILD | WS_VISIBLE,
            statusX, 5, 50, 20, g_hStatusBar, NULL, NULL, NULL);
        g_hStatusCS2 = CreateWindow(TEXT("STATIC"), TEXT("Disconnected"),
            WS_CHILD | WS_VISIBLE,
            statusX + 55, 5, 120, 20, g_hStatusBar, NULL, NULL, NULL);
        SendMessage(g_hStatusCS2, WM_SETFONT, (WPARAM)g_hFont, TRUE);

        statusX = 180;
        CreateWindow(TEXT("STATIC"), TEXT("WS:"),
            WS_CHILD | WS_VISIBLE,
            statusX, 5, 40, 20, g_hStatusBar, NULL, NULL, NULL);
        g_hStatusWS = CreateWindow(TEXT("STATIC"), TEXT("Disconnected"),
            WS_CHILD | WS_VISIBLE,
            statusX + 45, 5, 120, 20, g_hStatusBar, NULL, NULL, NULL);
        SendMessage(g_hStatusWS, WM_SETFONT, (WPARAM)g_hFont, TRUE);

        statusX = 350;
        g_hStatusFPS = CreateWindow(TEXT("STATIC"), TEXT("0 FPS"),
            WS_CHILD | WS_VISIBLE,
            statusX, 5, 80, 20, g_hStatusBar, NULL, NULL, NULL);
        SendMessage(g_hStatusFPS, WM_SETFONT, (WPARAM)g_hFont, TRUE);

        return 0;
    }

    case WM_CTLCOLORSTATIC: {
        HDC hdcStatic = (HDC)wParam;
        HWND hwndStatic = (HWND)lParam;

        if (hwndStatic == g_hStatusBar) {
            SetBkColor(hdcStatic, RGB(30, 30, 35));
            return (LRESULT)g_hBrushBg;
        }

        SetTextColor(hdcStatic, RGB(220, 220, 220));
        SetBkColor(hdcStatic, RGB(30, 30, 35));
        return (LRESULT)g_hBrushBg;
    }

    case WM_APP_LOG: {
        struct LogData {
            std::wstring msg;
            COLORREF color;
        };
        LogData* pData = (LogData*)lParam;

        CHARFORMAT2 cf = {};
        cf.cbSize = sizeof(CHARFORMAT2);
        cf.dwMask = CFM_COLOR;
        cf.crTextColor = pData->color;

        int len = GetWindowTextLength(g_hLogRich);
        SendMessage(g_hLogRich, EM_SETSEL, len, len);
        SendMessage(g_hLogRich, EM_SETCHARFORMAT, SCF_SELECTION, (LPARAM)&cf);
        SendMessage(g_hLogRich, EM_REPLACESEL, 0, (LPARAM)pData->msg.c_str());
        SendMessage(g_hLogRich, EM_REPLACESEL, 0, (LPARAM)L"\r\n");

        delete pData;
        return 0;
    }

    case WM_APP_STATUS: {
        StatusInfo* info = (StatusInfo*)lParam;

        static const COLORREF statusColors[] = { RGB(255, 100, 100), RGB(255, 200, 0), RGB(100, 255, 100) };
        COLORREF color = statusColors[info->color];

        HWND targetWnd = NULL;
        if (info->type == StatusType::CS2) targetWnd = g_hStatusCS2;
        else if (info->type == StatusType::WEBSOCKET) targetWnd = g_hStatusWS;
        else if (info->type == StatusType::FPS) targetWnd = g_hStatusFPS;

        if (targetWnd) {
            SetWindowTextA(targetWnd, info->text.c_str());

            HDC hdc = GetDC(targetWnd);
            SetTextColor(hdc, color);
            ReleaseDC(targetWnd, hdc);
            InvalidateRect(targetWnd, NULL, TRUE);
        }

        delete info;
        return 0;
    }

    case WM_DESTROY:
        if (g_hFont) DeleteObject(g_hFont);
        if (g_hFontBold) DeleteObject(g_hFontBold);
        if (g_hBrushBg) DeleteObject(g_hBrushBg);
        if (g_hBrushDark) DeleteObject(g_hBrushDark);
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProc(hWnd, msg, wParam, lParam);
}

int APIENTRY WinMain(HINSTANCE hInst, HINSTANCE, LPSTR, int nCmdShow) {
    const char* CNAME = "CS2WebRadar";
    WNDCLASSEX wc = { 0 };
    wc.cbSize = sizeof(WNDCLASSEX);
    wc.lpfnWndProc = WndProc;
    wc.hInstance = hInst;
    wc.lpszClassName = CNAME;
    wc.hCursor = LoadCursor(NULL, IDC_ARROW);
    wc.hbrBackground = CreateSolidBrush(RGB(30, 30, 35));
    wc.hIcon = LoadIcon(NULL, IDI_APPLICATION);
    wc.hIconSm = LoadIcon(NULL, IDI_APPLICATION);
    RegisterClassEx(&wc);

    g_hMainWnd = CreateWindowEx(0, CNAME, "CS2 Web Radar - Premium Edition",
        WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX,
        CW_USEDEFAULT, CW_USEDEFAULT, 565, 460, NULL, NULL, hInst, NULL);

    if (!g_hMainWnd) return 0;

    ShowWindow(g_hMainWnd, nCmdShow);
    UpdateWindow(g_hMainWnd);

    CloseHandle(CreateThread(NULL, 0, AppLogic, NULL, 0, NULL));

    MSG msg;
    while (GetMessage(&msg, NULL, 0, 0)) {
        TranslateMessage(&msg);
        DispatchMessage(&msg);
    }
    return (int)msg.wParam;
}
