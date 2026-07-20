# Build Instructions

## Supported build host

- 64-bit Windows 10 or Windows 11
- Node.js 20 or newer
- Rust stable with the MSVC target
- Microsoft C++ Build Tools and a Windows SDK
- Microsoft Edge WebView2 Runtime

Internet access is allowed during setup only for approved Node, Rust, Tauri, Babylon.js, and Windows build dependencies. The finished application has no runtime dependency download. Tauri `webviewInstallMode` is `skip`.

## Obtain dependencies

```powershell
git clone https://github.com/1SAMAY/AI-City-of-My-Computer.git
cd AI-City-of-My-Computer
npm.cmd ci
```

`package-lock.json` and `src-tauri/Cargo.lock` pin the resolved dependency trees.

## Source verification

```powershell
npm.cmd run check
cargo test --manifest-path src-tauri/Cargo.toml live_inventory_smoke -- --ignored --nocapture
```

`npm.cmd run check` performs the production TypeScript/Vite build, 12 executable frontend checks, Rust unit tests, and Clippy with warnings denied. The ignored live-inventory smoke is explicit because it reads the current Windows installation.

## Optimized executable and installer

```powershell
npm.cmd run tauri build -- --no-bundle
npm.cmd run tauri build
```

Outputs:

- Optimized executable: `src-tauri\target\release\ai-city.exe`
- Tauri NSIS installer: `src-tauri\target\release\bundle\nsis\AI City of My Computer_0.1.1_x64-setup.exe`

The installer is unsigned unless publisher Samay provides a valid code-signing certificate.

## Assemble v0.1.1 release files

Commit the exact source intended for release, complete the optimized build, then run:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\Build-Release.ps1
```

The script creates:

- `releases\AI-City-of-My-Computer-Setup-v0.1.1.exe`
- `releases\AI-City-of-My-Computer-Portable-v0.1.1.zip`
- `releases\AI-City-of-My-Computer-Source-v0.1.1.zip`
- `releases\SHA256SUMS.txt`

The portable archive contains the optimized executable renamed to `AI City of My Computer.exe` plus README, build instructions, changelog, release notes, test report, user guide, and third-party notices. The source archive is produced from committed Git content, not from `node_modules`, `dist`, or Rust build output.

## Release verification

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\Test-Release.ps1
```

This verifies all required files and SHA-256 entries, extracts both ZIPs to safe temporary folders, checks the portable documentation/executable, checks source structure/version metadata, and records installer/portable Authenticode status.

For a future clean Windows 10 or Windows 11 x64 machine:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\Test-CleanMachine.ps1
```

For a current-machine stability observation:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\Test-Soak.ps1 `
  -Executable .\src-tauri\target\release\ai-city.exe `
  -Minutes 30
```

The clean-machine script prepares and records the test environment; its listed manual checks must still be performed by a tester. Do not claim clean Windows 10/11 coverage unless those checks were actually completed on those machines.
