# Run from the repository root in Developer PowerShell for Visual Studio, or a shell with cl.exe on PATH.
$ErrorActionPreference = "Stop"

function Require-Command([string]$Name, [string]$Hint) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "Missing '$Name'. $Hint"
  }
}

function Require-Version([string]$Name, [string]$Expected, [string]$Actual) {
  if ($Actual -ne $Expected) {
    throw "$Name version mismatch. Expected $Expected, found $Actual."
  }
}

Write-Host "== Musician's Notebook Phase 0 verification ==" -ForegroundColor Cyan

Require-Command "node" "Install Node.js 26.15.0."
Require-Command "pnpm" "Install Corepack 0.37.0, then run 'corepack enable pnpm' and 'corepack install'."
Require-Command "rustc" "Install Rust using rustup with the MSVC host toolchain."
Require-Command "cargo" "Install Rust using rustup."
Require-Command "rustup" "Install rustup and the stable MSVC toolchain."
Require-Command "cl" "Install Visual Studio Build Tools with the Desktop development with C++ workload."

Require-Version "Node.js" "v26.15.0" (node --version)
Require-Version "pnpm" "12.29.0" (pnpm --version)

$rustTarget = rustup target list --installed
if ($rustTarget -notcontains "x86_64-pc-windows-msvc") {
  throw "Missing Rust target x86_64-pc-windows-msvc. Run: rustup target add x86_64-pc-windows-msvc"
}

$webViewRoots = @(
  "HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients",
  "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients"
)
$webViewInstalled = $false
foreach ($root in $webViewRoots) {
  if (Test-Path $root) {
    foreach ($client in Get-ChildItem $root -ErrorAction SilentlyContinue) {
      $metadata = Get-ItemProperty $client.PSPath -ErrorAction SilentlyContinue
      if ($metadata.name -like "*WebView2 Runtime*") {
        $webViewInstalled = $true
      }
    }
  }
}
if (-not $webViewInstalled) {
  throw "Microsoft Edge WebView2 Runtime was not found in the machine-wide EdgeUpdate registry. Install the Evergreen WebView2 Runtime."
}

Write-Host "Node: $(node --version)"
Write-Host "pnpm: $(pnpm --version)"
Write-Host "Rust: $(rustc --version)"
Write-Host "Cargo: $(cargo --version)"
Write-Host "MSVC linker: $((Get-Command cl).Source)"
Write-Host "WebView2 Runtime: detected"

Write-Host "Generating/updating pnpm-lock.yaml and installing dependencies..." -ForegroundColor Cyan
pnpm install

if (-not (Test-Path "pnpm-lock.yaml")) {
  throw "pnpm install did not create pnpm-lock.yaml."
}

Write-Host "Running workspace typecheck..." -ForegroundColor Cyan
pnpm typecheck
Write-Host "Running unit tests..." -ForegroundColor Cyan
pnpm test
Write-Host "Building PWA and domain packages..." -ForegroundColor Cyan
pnpm build
Write-Host "Checking formatting..." -ForegroundColor Cyan
pnpm format:check
Write-Host "Building Windows desktop shell..." -ForegroundColor Cyan
pnpm desktop:build

Write-Host "Phase 0 commands completed. Review and commit pnpm-lock.yaml, then attach this output to the implementation handoff." -ForegroundColor Green
