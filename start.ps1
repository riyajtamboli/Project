# Builds the website and starts the shop at http://localhost:8080
#   start.cmd          build and run the shop
#   start.cmd -Dev     for changing the code: also opens http://localhost:5173, which updates as you save
param([switch]$Dev)
$ErrorActionPreference = 'Stop'

# Find a JDK 17 or newer. JAVA_HOME may point to an old Java 8, so check it instead of trusting it.
function Get-JdkVersion($folder) {
    $release = Join-Path $folder 'release'
    if ((Test-Path (Join-Path $folder 'bin\javac.exe')) -and (Test-Path $release)) {
        if ((Get-Content $release -Raw) -match 'JAVA_VERSION="(\d+)') { return [int]$Matches[1] }
    }
    return 0
}
$folders = @()
if ($env:JAVA_HOME) { $folders += $env:JAVA_HOME }
foreach ($root in "$env:ProgramFiles\Java", "$env:ProgramFiles\Eclipse Adoptium", "$env:ProgramFiles\Microsoft") {
    if (Test-Path $root) { $folders += (Get-ChildItem $root -Directory).FullName }
}
$jdk = $folders | Where-Object { (Get-JdkVersion $_) -ge 17 } | Select-Object -First 1
if (-not $jdk) { throw 'Java JDK 17 or newer is needed. Get it from https://adoptium.net and run this again.' }
$env:JAVA_HOME = $jdk

Push-Location "$PSScriptRoot\frontend"
try {
    if (-not (Test-Path node_modules)) {
        npm install
        if ($LASTEXITCODE) { throw 'npm install failed.' }
    }
    if ($Dev) {
        Start-Process cmd -ArgumentList '/k', 'npm run dev -- --open'
    } else {
        npm run build
        if ($LASTEXITCODE) { throw 'Building the website failed.' }
    }
} finally { Pop-Location }

Push-Location "$PSScriptRoot\backend"
try {
    Write-Host 'Starting the shop. Open http://localhost:8080 once it says "Started ShopApplication". Press Ctrl+C to stop.'
    & .\mvnw.cmd -q spring-boot:run
} finally { Pop-Location }
