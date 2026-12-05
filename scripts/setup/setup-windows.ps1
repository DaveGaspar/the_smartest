# Setup for Windows 10/11. Safe to re-run. Asks before installing anything or using admin rights.
#   .\setup-windows.ps1 [-Yes] [-NoSeed] [-Dev]
#   -Yes     non-interactive, accept the defaults
#   -NoSeed  skip the demo content
#   -Dev     skip the production build
param([switch]$Yes, [switch]$NoSeed, [switch]$Dev)

$ErrorActionPreference = 'Stop'
$Root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $Root

function Step($msg) { Write-Host "`n==> $msg" -ForegroundColor Cyan }
function Info($msg) { Write-Host "    $msg" }
function Warn($msg) { Write-Host "    $msg" -ForegroundColor Yellow }
function Ask($question, [bool]$default = $true) {
  if ($Yes) { return $default }
  $hint = if ($default) { '[Y/n]' } else { '[y/N]' }
  $a = Read-Host "    $question $hint"
  if ([string]::IsNullOrWhiteSpace($a)) { return $default }
  return $a -match '^(y|yes)$'
}
function Prompt($question, $default) {
  if ($Yes) { return $default }
  $a = Read-Host "    $question [$default]"
  if ([string]::IsNullOrWhiteSpace($a)) { return $default }
  return $a.Trim()
}
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}
function Node-Major {
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { return 0 }
  return [int]((node -v) -replace '^v(\d+).*', '$1')
}

# 1. Git and Node 22+ ---------------------------------------------------------------
Step 'Checking Git and Node.js'
if (Get-Command git -ErrorAction SilentlyContinue) { Info (git --version) } else { Warn 'Git not found. Install it from https://git-scm.com (only needed for updates).' }

$major = Node-Major
if ($major -ge 22) {
  Info "Node.js $(node -v) found."
} else {
  if ($major -gt 0) { Warn "Node.js $(node -v) is too old (22 or newer is needed)." } else { Warn 'Node.js not found.' }
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { throw 'winget is not available. Install Node.js LTS from https://nodejs.org and run this script again.' }
  if (Ask 'Install Node.js LTS now with winget (may show an administrator prompt)?') {
    winget install --id OpenJS.NodeJS.LTS --exact --accept-package-agreements --accept-source-agreements
    Refresh-Path
    if ((Node-Major) -lt 22) { throw 'Node.js 22+ still not found. Open a new terminal and run this script again.' }
    Info "Node.js $(node -v) installed."
  } else {
    throw 'Node.js 22+ is required. Install it from https://nodejs.org and run this script again.'
  }
}

# 2. Dependencies -----------------------------------------------------------------------
Step 'Installing dependencies (npm ci)'
npm ci
if ($LASTEXITCODE -ne 0) { throw 'npm ci failed. See the messages above.' }
node -e "new (require('better-sqlite3'))(':memory:').close()"
if ($LASTEXITCODE -ne 0) {
  Warn 'The SQLite module (better-sqlite3) could not be loaded.'
  Warn 'Fix: install "Visual Studio Build Tools" with the "Desktop development with C++" workload,'
  Warn 'then run: npm rebuild better-sqlite3   (and run this script again).'
  throw 'better-sqlite3 is not usable.'
}
Info 'SQLite module OK.'

# 3. .env ------------------------------------------------------------------------------
Step 'Configuring .env'
$envFile = Join-Path $Root '.env'
if (Test-Path $envFile) {
  Info '.env already exists; keeping it.'
} else {
  $pin = Prompt 'Admin PIN (4-12 digits)' '1234'
  while ($pin -notmatch '^\d{4,12}$') { $pin = Prompt 'The PIN must be 4-12 digits. Admin PIN' '1234' }
  $port = Prompt 'Port' '3000'
  (Get-Content (Join-Path $Root '.env.example')) `
    -replace '^PORT=.*', "PORT=$port" `
    -replace '^ADMIN_PIN=.*', "ADMIN_PIN=$pin" | Set-Content -Encoding ascii $envFile
  Info 'Created .env.'
}
$port = ((Get-Content $envFile | Where-Object { $_ -match '^PORT=' }) -replace '^PORT=', '').Trim()
if (-not $port) { $port = '3000' }

# 4. Database and demo content ------------------------------------------------------------
Step 'Running database migrations'
npm run db:migrate
if ($LASTEXITCODE -ne 0) { throw 'Database migration failed.' }
if (-not $NoSeed) {
  if (Ask 'Load the demo content (questions, topics, decipher words)?') {
    npm run seed
    if ($LASTEXITCODE -ne 0) { throw 'Seeding failed.' }
  }
}

# 5. Production build ------------------------------------------------------------------------
if ($Dev) {
  Step 'Skipping the production build (-Dev)'
} else {
  Step 'Building for production'
  npm run build
  if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
}

# 6. Firewall --------------------------------------------------------------------------------
Step "Opening port $port to the local network (Windows Firewall, Private profile)"
$ruleName = "The Brainiest (TCP $port)"
if (Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue) {
  Info 'Firewall rule already exists.'
} elseif (Ask 'Add a firewall rule so phones can connect? (needs an administrator prompt)') {
  $cmd = "New-NetFirewallRule -DisplayName '$ruleName' -Direction Inbound -Protocol TCP -LocalPort $port -Action Allow -Profile Private"
  $p = Start-Process powershell -Verb RunAs -Wait -PassThru -ArgumentList '-NoProfile', '-Command', $cmd
  if ($p.ExitCode -eq 0) { Info 'Firewall rule added.' } else { Warn 'Could not add the firewall rule. See https://github.com/DaveGaspar/the_smartest/wiki/Troubleshooting' }
} else {
  Warn 'Skipped. If phones cannot connect, allow the port in Windows Firewall.'
}

# 7. cloudflared (tunnel for players on other networks) -----------------------------------------
Step 'Checking cloudflared (lets players on other networks join)'
if (Get-Command cloudflared -ErrorAction SilentlyContinue) {
  Info 'cloudflared found.'
} elseif (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
  Warn 'winget is not available, so cloudflared was not installed. Players will need the Wi-Fi.'
} elseif (Ask 'Install cloudflared with winget so players on other networks can join (may show an administrator prompt)?') {
  winget install --id Cloudflare.cloudflared --exact --accept-package-agreements --accept-source-agreements
  Refresh-Path
  if (Get-Command cloudflared -ErrorAction SilentlyContinue) { Info 'cloudflared installed.' }
  else { Warn 'cloudflared is not on PATH yet. Open a new terminal; if the start script still cannot find it, install it again.' }
} else {
  Warn 'Skipped. Players will need the Wi-Fi.'
}

# 8. Git hooks ---------------------------------------------------------------------------------
Step 'Activating git hooks'
if ((Test-Path (Join-Path $Root '.git')) -and (Get-Command git -ErrorAction SilentlyContinue)) {
  git config core.hooksPath .githooks
  Info 'core.hooksPath = .githooks'
} else {
  Info 'Not a git checkout; skipped.'
}

# 9. Done --------------------------------------------------------------------------------------
Step 'Done'
$ips = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -notmatch '^(127\.|169\.254\.)' } | Select-Object -ExpandProperty IPAddress
if (-not $ips) { $ips = @('localhost') }
foreach ($ip in $ips) {
  Info "Dashboard: http://${ip}:$port/"
  Info "Admin:     http://${ip}:$port/admin"
  Info "Players:   http://${ip}:$port/play"
}
if ($Dev) { Info 'Start the dev servers with:  npm run dev   (players use port 5173 in dev)' }
else { Info 'Start the game with:  scripts\setup\start-windows.bat   (add --open to open the dashboard)' }
