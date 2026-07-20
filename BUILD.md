# Build Instructions

## Supported build host

- 64-bit Windows 10 or Windows 11
- Node.js 20 or newer
- Rust stable with the MSVC target
- Microsoft C++ Build Tools and a Windows SDK
- WebView2 Runtime

Internet access is allowed during setup only for the approved Node, Rust, Tauri, Babylon.js, and Windows build dependencies. The finished application has no runtime download step. Tauri's Windows `webviewInstallMode` is explicitly `skip`, so the NSIS installer also performs no WebView2 download.

## Reproduce the dependency tree

```powershell
git clone https://github.com/1SAMAY/AI-City-of-My-Computer.git
cd AI-City-of-My-Computer
npm.cmd ci
```

`package-lock.json` and `src-tauri/Cargo.lock` pin the resolved dependency trees.

## Verify source

```powershell
npm.cmd run check
cargo test --manifest-path src-tauri/Cargo.toml live_inventory_smoke -- --ignored --nocapture
```

## Build release artifacts

```powershell
npm.cmd run tauri build
```

The optimized executable is created at `src-tauri\target\release\ai-city.exe`; the unsigned NSIS installer is created below `src-tauri\target\release\bundle\nsis`.

The portable package is the optimized executable renamed to `AI City of My Computer.exe` together with `README.md`, `BUILD.md`, `RELEASE_NOTES.md`, `TEST-REPORT.md`, `THIRD_PARTY_NOTICES.md`, and `USER_GUIDE.md`. Generate SHA-256 values with `Get-FileHash -Algorithm SHA256` and place them in `releases\SHA256SUMS.txt`.

## Release QA

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\Test-Release.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\Test-CleanMachine.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\Test-Soak.ps1 -Executable .\src-tauri\target\release\ai-city.exe -Minutes 30
```

Code signing is intentionally omitted unless publisher Samay supplies a valid certificate. Do not claim Windows 10 or Windows 11 clean-machine results unless those scripts and the manual checklist were actually completed on those machines.
