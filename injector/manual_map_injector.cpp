#include <Windows.h>
#include <TlHelp32.h>
#include <iostream>
#include <fstream>
#include <vector>

// Manual Map shellcode structure
typedef HMODULE(WINAPI* pLoadLibraryA)(LPCSTR);
typedef FARPROC(WINAPI* pGetProcAddress)(HMODULE, LPCSTR);
typedef INT(WINAPI* dllmain)(HMODULE, DWORD, LPVOID);

struct MANUAL_MAPPING_DATA
{
    pLoadLibraryA fnLoadLibraryA;
    pGetProcAddress fnGetProcAddress;
    HMODULE hMod;
};

DWORD GetProcessIdByName(const wchar_t* processName)
{
    DWORD pid = 0;
    HANDLE snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);

    if (snapshot != INVALID_HANDLE_VALUE)
    {
        PROCESSENTRY32W entry;
        entry.dwSize = sizeof(entry);

        if (Process32FirstW(snapshot, &entry))
        {
            do
            {
                if (_wcsicmp(entry.szExeFile, processName) == 0)
                {
                    pid = entry.th32ProcessID;
                    break;
                }
            } while (Process32NextW(snapshot, &entry));
        }
        CloseHandle(snapshot);
    }

    return pid;
}

void __stdcall Shellcode(MANUAL_MAPPING_DATA* pData)
{
    if (!pData)
        return;

    BYTE* pBase = reinterpret_cast<BYTE*>(pData->hMod);
    auto* pOpt = &reinterpret_cast<IMAGE_NT_HEADERS*>(pBase + reinterpret_cast<IMAGE_DOS_HEADER*>(pData->hMod)->e_lfanew)->OptionalHeader;

    // Load imports
    auto* pImportDescr = reinterpret_cast<IMAGE_IMPORT_DESCRIPTOR*>(pBase + pOpt->DataDirectory[IMAGE_DIRECTORY_ENTRY_IMPORT].VirtualAddress);

    while (pImportDescr->Name)
    {
        char* szMod = reinterpret_cast<char*>(pBase + pImportDescr->Name);
        HMODULE hDll = pData->fnLoadLibraryA(szMod);

        ULONG_PTR* pThunkRef = reinterpret_cast<ULONG_PTR*>(pBase + pImportDescr->OriginalFirstThunk);
        ULONG_PTR* pFuncRef = reinterpret_cast<ULONG_PTR*>(pBase + pImportDescr->FirstThunk);

        if (!pThunkRef)
            pThunkRef = pFuncRef;

        for (; *pThunkRef; ++pThunkRef, ++pFuncRef)
        {
            if (IMAGE_SNAP_BY_ORDINAL(*pThunkRef))
            {
                *pFuncRef = (ULONG_PTR)pData->fnGetProcAddress(hDll, reinterpret_cast<char*>(*pThunkRef & 0xFFFF));
            }
            else
            {
                auto* pImport = reinterpret_cast<IMAGE_IMPORT_BY_NAME*>(pBase + (*pThunkRef));
                *pFuncRef = (ULONG_PTR)pData->fnGetProcAddress(hDll, pImport->Name);
            }
        }
        ++pImportDescr;
    }

    // Relocations
    if (pOpt->DataDirectory[IMAGE_DIRECTORY_ENTRY_BASERELOC].Size)
    {
        auto* pRelocData = reinterpret_cast<IMAGE_BASE_RELOCATION*>(pBase + pOpt->DataDirectory[IMAGE_DIRECTORY_ENTRY_BASERELOC].VirtualAddress);
        const ULONG_PTR delta = reinterpret_cast<ULONG_PTR>(pBase) - pOpt->ImageBase;

        while (pRelocData->VirtualAddress)
        {
            UINT AmountOfEntries = (pRelocData->SizeOfBlock - sizeof(IMAGE_BASE_RELOCATION)) / sizeof(WORD);
            WORD* pRelativeInfo = reinterpret_cast<WORD*>(pRelocData + 1);

            for (UINT i = 0; i != AmountOfEntries; ++i, ++pRelativeInfo)
            {
                if (RELOC_FLAG(*pRelativeInfo))
                {
                    UINT_PTR* pPatch = reinterpret_cast<UINT_PTR*>(pBase + pRelocData->VirtualAddress + ((*pRelativeInfo) & 0xFFF));
                    *pPatch += delta;
                }
            }
            pRelocData = reinterpret_cast<IMAGE_BASE_RELOCATION*>(reinterpret_cast<BYTE*>(pRelocData) + pRelocData->SizeOfBlock);
        }
    }

    // TLS callbacks
    if (pOpt->DataDirectory[IMAGE_DIRECTORY_ENTRY_TLS].Size)
    {
        auto* pTLS = reinterpret_cast<IMAGE_TLS_DIRECTORY*>(pBase + pOpt->DataDirectory[IMAGE_DIRECTORY_ENTRY_TLS].VirtualAddress);
        auto* pCallback = reinterpret_cast<PIMAGE_TLS_CALLBACK*>(pTLS->AddressOfCallBacks);

        for (; pCallback && *pCallback; ++pCallback)
            (*pCallback)(pBase, DLL_PROCESS_ATTACH, nullptr);
    }

    // Call DllMain
    auto DllMain = reinterpret_cast<dllmain>(pBase + pOpt->AddressOfEntryPoint);
    DllMain(reinterpret_cast<HMODULE>(pBase), DLL_PROCESS_ATTACH, nullptr);
}

DWORD RELOC_FLAG(WORD val)
{
    return (val >> 0x0C) == IMAGE_REL_BASED_DIR64;
}

bool ManualMapDll(HANDLE hProcess, const std::vector<BYTE>& dllData)
{
    std::cout << "[+] Starting Manual Map injection...\n";

    // Parse PE headers
    auto* pDosHeader = reinterpret_cast<const IMAGE_DOS_HEADER*>(dllData.data());
    if (pDosHeader->e_magic != IMAGE_DOS_SIGNATURE)
    {
        std::cerr << "[-] Invalid DOS signature\n";
        return false;
    }

    auto* pNtHeaders = reinterpret_cast<const IMAGE_NT_HEADERS*>(dllData.data() + pDosHeader->e_lfanew);
    if (pNtHeaders->Signature != IMAGE_NT_SIGNATURE)
    {
        std::cerr << "[-] Invalid NT signature\n";
        return false;
    }

    // Allocate memory in target process
    SIZE_T imageSize = pNtHeaders->OptionalHeader.SizeOfImage;
    LPVOID pTargetBase = VirtualAllocEx(hProcess, nullptr, imageSize, MEM_COMMIT | MEM_RESERVE, PAGE_EXECUTE_READWRITE);

    if (!pTargetBase)
    {
        std::cerr << "[-] Failed to allocate memory in target process\n";
        return false;
    }

    std::cout << "[+] Allocated memory at: 0x" << pTargetBase << "\n";

    // Write headers
    if (!WriteProcessMemory(hProcess, pTargetBase, dllData.data(), pNtHeaders->OptionalHeader.SizeOfHeaders, nullptr))
    {
        std::cerr << "[-] Failed to write headers\n";
        VirtualFreeEx(hProcess, pTargetBase, 0, MEM_RELEASE);
        return false;
    }

    // Write sections
    auto* pSectionHeader = IMAGE_FIRST_SECTION(pNtHeaders);
    for (WORD i = 0; i < pNtHeaders->FileHeader.NumberOfSections; ++i, ++pSectionHeader)
    {
        if (pSectionHeader->SizeOfRawData)
        {
            if (!WriteProcessMemory(hProcess,
                static_cast<BYTE*>(pTargetBase) + pSectionHeader->VirtualAddress,
                dllData.data() + pSectionHeader->PointerToRawData,
                pSectionHeader->SizeOfRawData, nullptr))
            {
                std::cerr << "[-] Failed to write section: " << pSectionHeader->Name << "\n";
                VirtualFreeEx(hProcess, pTargetBase, 0, MEM_RELEASE);
                return false;
            }
        }
    }

    std::cout << "[+] Sections written successfully\n";

    // Allocate memory for loader data
    MANUAL_MAPPING_DATA data;
    data.fnLoadLibraryA = LoadLibraryA;
    data.fnGetProcAddress = GetProcAddress;
    data.hMod = static_cast<HMODULE>(pTargetBase);

    LPVOID pLoaderMemory = VirtualAllocEx(hProcess, nullptr, sizeof(MANUAL_MAPPING_DATA), MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
    if (!pLoaderMemory)
    {
        std::cerr << "[-] Failed to allocate loader memory\n";
        VirtualFreeEx(hProcess, pTargetBase, 0, MEM_RELEASE);
        return false;
    }

    if (!WriteProcessMemory(hProcess, pLoaderMemory, &data, sizeof(MANUAL_MAPPING_DATA), nullptr))
    {
        std::cerr << "[-] Failed to write loader data\n";
        VirtualFreeEx(hProcess, pTargetBase, 0, MEM_RELEASE);
        VirtualFreeEx(hProcess, pLoaderMemory, 0, MEM_RELEASE);
        return false;
    }

    // Allocate memory for shellcode
    LPVOID pShellcode = VirtualAllocEx(hProcess, nullptr, 4096, MEM_COMMIT | MEM_RESERVE, PAGE_EXECUTE_READWRITE);
    if (!pShellcode)
    {
        std::cerr << "[-] Failed to allocate shellcode memory\n";
        VirtualFreeEx(hProcess, pTargetBase, 0, MEM_RELEASE);
        VirtualFreeEx(hProcess, pLoaderMemory, 0, MEM_RELEASE);
        return false;
    }

    if (!WriteProcessMemory(hProcess, pShellcode, Shellcode, 4096, nullptr))
    {
        std::cerr << "[-] Failed to write shellcode\n";
        VirtualFreeEx(hProcess, pTargetBase, 0, MEM_RELEASE);
        VirtualFreeEx(hProcess, pLoaderMemory, 0, MEM_RELEASE);
        VirtualFreeEx(hProcess, pShellcode, 0, MEM_RELEASE);
        return false;
    }

    std::cout << "[+] Shellcode written, creating remote thread...\n";

    // Create remote thread
    HANDLE hThread = CreateRemoteThread(hProcess, nullptr, 0,
        reinterpret_cast<LPTHREAD_START_ROUTINE>(pShellcode), pLoaderMemory, 0, nullptr);

    if (!hThread)
    {
        std::cerr << "[-] Failed to create remote thread\n";
        VirtualFreeEx(hProcess, pTargetBase, 0, MEM_RELEASE);
        VirtualFreeEx(hProcess, pLoaderMemory, 0, MEM_RELEASE);
        VirtualFreeEx(hProcess, pShellcode, 0, MEM_RELEASE);
        return false;
    }

    std::cout << "[+] Remote thread created, waiting...\n";
    WaitForSingleObject(hThread, INFINITE);
    CloseHandle(hThread);

    // Cleanup
    VirtualFreeEx(hProcess, pLoaderMemory, 0, MEM_RELEASE);
    VirtualFreeEx(hProcess, pShellcode, 0, MEM_RELEASE);

    std::cout << "[+] Injection complete!\n";
    return true;
}

int main(int argc, char* argv[])
{
    std::cout << "=== CS2 Manual Map Injector ===\n\n";

    if (argc < 2)
    {
        std::cerr << "Usage: injector.exe <path_to_dll>\n";
        return 1;
    }

    // Find CS2 process
    DWORD pid = GetProcessIdByName(L"cs2.exe");
    if (!pid)
    {
        std::cerr << "[-] CS2 process not found!\n";
        return 1;
    }

    std::cout << "[+] Found CS2 (PID: " << pid << ")\n";

    // Open process
    HANDLE hProcess = OpenProcess(PROCESS_ALL_ACCESS, FALSE, pid);
    if (!hProcess)
    {
        std::cerr << "[-] Failed to open process (error: " << GetLastError() << ")\n";
        return 1;
    }

    std::cout << "[+] Process opened successfully\n";

    // Read DLL file
    std::ifstream file(argv[1], std::ios::binary | std::ios::ate);
    if (!file)
    {
        std::cerr << "[-] Failed to open DLL file\n";
        CloseHandle(hProcess);
        return 1;
    }

    size_t fileSize = file.tellg();
    file.seekg(0, std::ios::beg);

    std::vector<BYTE> dllData(fileSize);
    file.read(reinterpret_cast<char*>(dllData.data()), fileSize);
    file.close();

    std::cout << "[+] DLL loaded (" << fileSize << " bytes)\n";

    // Inject
    bool success = ManualMapDll(hProcess, dllData);

    CloseHandle(hProcess);

    if (success)
    {
        std::cout << "\n[SUCCESS] DLL injected into CS2!\n";
        return 0;
    }
    else
    {
        std::cerr << "\n[FAILED] Injection failed!\n";
        return 1;
    }
}
