# Build the ANLM NEXUS Android APK
#
# Usage (from anywhere):
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools/build-apk.ps1
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools/build-apk.ps1 -ServerUrl http://192.168.1.10:5000
#
# Requirements:
#   - JDK 21 (Android Studio: Settings > Build, Execution, Deployment > Build Tools > Gradle > Gradle JDK > Download JDK 21)
#   - Android SDK with at least one platform installed (Android Studio > SDK Manager)
#   - Internet access on the first run so Gradle can download its toolchain
#
# The finished installer is copied to backend/downloads/anlm-nexus.apk and is
# picked up automatically by GET /api/public/downloads/android.

param(
  [string]$ServerUrl = 'http://10.11.106.31:5000',
  [string]$JdkHome = ''
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$mobileDir = Join-Path $root 'mobile'
$androidDir = Join-Path $mobileDir 'android'
$outputDir = Join-Path $root 'backend\downloads'
$outputApk = Join-Path $outputDir 'anlm-nexus.apk'

function Get-JavaMajorVersion([string]$javaExe) {
  try {
    $output = & $javaExe -version 2>&1 | Out-String
    if ($output -match 'version "(\d+)(?:\.(\d+))?') {
      $major = [int]$Matches[1]
      if ($major -eq 1 -and $Matches[2]) { return [int]$Matches[2] }
      return $major
    }
  } catch {
    return 0
  }
  return 0
}

function Find-Jdk21 {
  $candidates = @()
  if ($JdkHome) { $candidates += $JdkHome }
  if ($env:JAVA_HOME) { $candidates += $env:JAVA_HOME }
  $patterns = @(
    'C:\Program Files\Microsoft\jdk-21*',
    'C:\Program Files\Eclipse Adoptium\jdk-21*',
    'C:\Program Files\Java\jdk-21*',
    'C:\Program Files\Amazon Corretto\jdk21*',
    "$env:LOCALAPPDATA\Programs\Eclipse Adoptium\jdk-21*",
    "$env:LOCALAPPDATA\Java\jdk-21*"
  )
  foreach ($pattern in $patterns) {
    $candidates += Get-Item $pattern -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }
  }

  foreach ($candidate in $candidates) {
    if (-not $candidate) { continue }
    $javaExe = Join-Path $candidate 'bin\java.exe'
    if (-not (Test-Path $javaExe)) { continue }
    $major = Get-JavaMajorVersion $javaExe
    # Gradle 8.14 runs on Java 17-24; Capacitor 8 requires Java 21+.
    if ($major -ge 21 -and $major -le 24) { return $candidate }
  }
  return $null
}

function Find-AndroidSdk {
  $candidates = @()
  if ($env:ANDROID_HOME) { $candidates += $env:ANDROID_HOME }
  if ($env:ANDROID_SDK_ROOT) { $candidates += $env:ANDROID_SDK_ROOT }
  $candidates += "$env:LOCALAPPDATA\Android\Sdk"

  foreach ($candidate in $candidates) {
    if (-not $candidate) { continue }
    if (-not (Test-Path $candidate)) { continue }
    $platforms = Get-ChildItem (Join-Path $candidate 'platforms') -Directory -ErrorAction SilentlyContinue
    $buildTools = Get-ChildItem (Join-Path $candidate 'build-tools') -Directory -ErrorAction SilentlyContinue
    if ($platforms -and $buildTools) { return $candidate }
  }
  return $null
}

Write-Host ''
Write-Host 'ANLM NEXUS - Android APK builder' -ForegroundColor Magenta
Write-Host "Server URL baked into the app: $ServerUrl" -ForegroundColor DarkGray
Write-Host ''

$jdk = Find-Jdk21
if (-not $jdk) {
  Write-Host 'No usable JDK found. Capacitor 8 needs JDK 21 (Gradle 8.14 supports Java 21-24).' -ForegroundColor Red
  Write-Host 'Open Android Studio > Settings > Build, Execution, Deployment > Build Tools > Gradle > Gradle JDK, download JDK 21,' -ForegroundColor Yellow
  Write-Host 'then run this script again with: -JdkHome "C:\path\to\jdk-21"' -ForegroundColor Yellow
  exit 1
}
Write-Host "JDK:     $jdk" -ForegroundColor Green

$sdk = Find-AndroidSdk
if (-not $sdk) {
  Write-Host 'Android SDK not ready. Install it from Android Studio > SDK Manager (Android 15/16 platform + build tools), then rerun.' -ForegroundColor Red
  exit 1
}
Write-Host "SDK:     $sdk" -ForegroundColor Green

$env:JAVA_HOME = $jdk
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
$env:ANLM_SERVER_URL = $ServerUrl
$env:Path = (Join-Path $jdk 'bin') + ';' + $env:Path

$localProperties = Join-Path $androidDir 'local.properties'
$sdkDirEscaped = $sdk.Replace('\', '\\')
Set-Content -Path $localProperties -Value "sdk.dir=$sdkDirEscaped" -Encoding ASCII

Write-Host ''
Write-Host '1/3 Syncing Capacitor project...' -ForegroundColor Cyan
Push-Location $mobileDir
try {
  & npx cap sync android
  if ($LASTEXITCODE -ne 0) { throw 'cap sync failed' }
} finally {
  Pop-Location
}

Write-Host ''
Write-Host '2/3 Building the debug APK (first run downloads Gradle dependencies)...' -ForegroundColor Cyan
Push-Location $androidDir
try {
  & .\gradlew.bat assembleDebug --no-daemon
  if ($LASTEXITCODE -ne 0) { throw 'Gradle build failed' }
} finally {
  Pop-Location
}

$builtApk = Join-Path $androidDir 'app\build\outputs\apk\debug\app-debug.apk'
if (-not (Test-Path $builtApk)) { throw "Build finished but $builtApk is missing." }

Write-Host ''
Write-Host '3/3 Publishing the installer...' -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null
Copy-Item -Path $builtApk -Destination $outputApk -Force

$sizeMb = [math]::Round((Get-Item $outputApk).Length / 1MB, 2)
Write-Host ''
Write-Host "APK ready: $outputApk ($sizeMb MB)" -ForegroundColor Green
Write-Host 'The download page is now live at /download and /api/public/downloads/android.' -ForegroundColor Green
Write-Host 'Phones must be on the same Wi-Fi as this server and pointed at your LAN IP.' -ForegroundColor Yellow
