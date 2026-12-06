# CS2 Process Analyzer
Write-Host "=== CS2 Process Analyzer ===" -ForegroundColor Cyan
Write-Host "Waiting for cs2.exe to start..." -ForegroundColor Yellow
Write-Host ""

# Wait for CS2 to start
while ($true) {
    $cs2 = Get-Process -Name "cs2" -ErrorAction SilentlyContinue
    if ($cs2) {
        Write-Host "[+] CS2 detected!" -ForegroundColor Green
        break
    }
    Start-Sleep -Seconds 1
}

# Get process info
$proc = Get-Process -Name "cs2"
$pid = $proc.Id
$path = $proc.Path
$modules = $proc.Modules | Select-Object ModuleName, FileName, ModuleMemorySize

Write-Host ""
Write-Host "=== PROCESS INFO ===" -ForegroundColor Cyan
Write-Host "PID: $pid"
Write-Host "Path: $path"
Write-Host "Architecture: x64"
Write-Host "Main Module: $($proc.MainModule.FileName)"
Write-Host ""

# Check protection
Write-Host "=== PROTECTION ===" -ForegroundColor Cyan
$hasAntiCheat = $modules | Where-Object { $_.ModuleName -match "battleye|eac|vac" }
if ($hasAntiCheat) {
    Write-Host "[!] Anti-cheat detected: $($hasAntiCheat.ModuleName)" -ForegroundColor Red
} else {
    Write-Host "[+] No obvious anti-cheat modules" -ForegroundColor Green
}
Write-Host ""

# Check VAC modules
$vacModules = $modules | Where-Object { $_.ModuleName -match "steam|tier0" }
Write-Host "=== STEAM/VAC MODULES ===" -ForegroundColor Cyan
foreach ($mod in $vacModules) {
    Write-Host "  - $($mod.ModuleName) ($([math]::Round($mod.ModuleMemorySize/1KB, 2)) KB)"
}
Write-Host ""

# Top 10 loaded modules
Write-Host "=== TOP MODULES ===" -ForegroundColor Cyan
$topModules = $modules | Sort-Object ModuleMemorySize -Descending | Select-Object -First 10
foreach ($mod in $topModules) {
    Write-Host "  - $($mod.ModuleName) ($([math]::Round($mod.ModuleMemorySize/1MB, 2)) MB)"
}
Write-Host ""

# Check if process is elevated
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
Write-Host "=== PRIVILEGES ===" -ForegroundColor Cyan
Write-Host "Script running as Admin: $isAdmin"

try {
    $handle = [System.Diagnostics.Process]::GetProcessById($pid).Handle
    Write-Host "[+] Can open process handle" -ForegroundColor Green
} catch {
    Write-Host "[-] Cannot open process handle" -ForegroundColor Red
}
Write-Host ""

# Output for injection
Write-Host "=== INJECTION INFO ===" -ForegroundColor Cyan
Write-Host "Target PID: $pid"
Write-Host "Target Path: $path"
Write-Host "Recommended: Manual Map or Thread Hijacking"
Write-Host ""

# Save to file
$output = @{
    PID = $pid
    Path = $path
    Modules = $modules.Count
    HasAntiCheat = ($hasAntiCheat -ne $null)
    CanOpenHandle = ($handle -ne $null)
} | ConvertTo-Json

$output | Out-File "cs2_analysis.json" -Encoding UTF8
Write-Host "[+] Analysis saved to cs2_analysis.json" -ForegroundColor Green
