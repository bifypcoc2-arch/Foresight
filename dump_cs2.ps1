# CS2 Memory Dumper
param(
    [int]$ProcessId = 31708
)

Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public class MemoryReader {
    [DllImport("kernel32.dll")]
    public static extern IntPtr OpenProcess(int dwDesiredAccess, bool bInheritHandle, int dwProcessId);

    [DllImport("kernel32.dll")]
    public static extern bool ReadProcessMemory(IntPtr hProcess, IntPtr lpBaseAddress, byte[] lpBuffer, int dwSize, out int lpNumberOfBytesRead);

    [DllImport("kernel32.dll")]
    public static extern bool CloseHandle(IntPtr hObject);
}
"@

Write-Host "=== CS2 Memory Dumper ===" -ForegroundColor Cyan
Write-Host ""

$proc = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
if (!$proc) {
    Write-Host "[-] Process $ProcessId not found!" -ForegroundColor Red
    exit 1
}

Write-Host "[+] Target: $($proc.ProcessName) (PID: $ProcessId)" -ForegroundColor Green
Write-Host ""

# Get key modules
$moduleList = @{
    "client.dll" = $null
    "engine2.dll" = $null
    "server.dll" = $null
    "schemasystem.dll" = $null
    "tier0.dll" = $null
}

Write-Host "=== MODULE BASES ===" -ForegroundColor Cyan
foreach ($mod in $proc.Modules) {
    if ($moduleList.ContainsKey($mod.ModuleName)) {
        $moduleList[$mod.ModuleName] = $mod.BaseAddress
        Write-Host ("{0,-20} 0x{1:X}" -f $mod.ModuleName, $mod.BaseAddress.ToInt64()) -ForegroundColor Yellow
    }
}
Write-Host ""

# Open process
$hProcess = [MemoryReader]::OpenProcess(0x0410, $false, $ProcessId)
if ($hProcess -eq [IntPtr]::Zero) {
    Write-Host "[-] Failed to open process!" -ForegroundColor Red
    exit 1
}

Write-Host "[+] Process handle obtained" -ForegroundColor Green
Write-Host ""

# Dump to JSON
$dump = @{
    Timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    ProcessId = $ProcessId
    ProcessName = $proc.ProcessName
    Modules = @{}
}

foreach ($key in $moduleList.Keys) {
    if ($moduleList[$key]) {
        $dump.Modules[$key] = "0x{0:X}" -f $moduleList[$key].ToInt64()
    }
}

# Save dump
$dumpPath = "cs2_dump_$(Get-Date -Format 'yyyyMMdd_HHmmss').json"
$dump | ConvertTo-Json -Depth 10 | Out-File $dumpPath -Encoding UTF8

Write-Host "=== DUMP SAVED ===" -ForegroundColor Cyan
Write-Host "File: $dumpPath" -ForegroundColor Yellow
Write-Host ""

Write-Host "=== INJECTION TARGETS ===" -ForegroundColor Cyan
Write-Host "Primary: client.dll (0x$($moduleList['client.dll'].ToString('X')))"
Write-Host "Engine: engine2.dll (0x$($moduleList['engine2.dll'].ToString('X')))"
Write-Host ""

[MemoryReader]::CloseHandle($hProcess)
Write-Host "[+] Done!" -ForegroundColor Green
