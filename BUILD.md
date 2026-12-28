# Build Instructions

## Build host

- 64-bit Windows 10 or Windows 11
- Node.js 20 or newer
- Rust stable with the MSVC target
- Microsoft C++ Build Tools and Windows SDK
- Microsoft Edge WebView2 Runtime

Build-time internet access is allowed only for approved Node, Rust, Tauri, Babylon.js, and Windows toolchain dependencies. The finished application has no runtime dependency download. Tauri uses `webviewInstallMode: "skip"`.

## Install and verify dependencies

```powershell
git clone https://github.com/1SAMAY/AI-City-of-My-Computer.git
cd AI-City-of-My-Computer
npm.cmd ci
npm.cmd run check
```

`npm.cmd run check` runs the production TypeScript/Vite build, 13 frontend executable check groups, Rust unit tests, and Clippy with warnings denied. The current-Windows live inventory test is intentionally excluded from the default suite because it reads host state.

Run that smoke explicitly when appropriate:

```powershell
cargo test --manifest-path src-tauri/Cargo.toml live_inventory_smoke -- --ignored --nocapture
```

The included traffic suite checks session history, heatmap thresholds, routes, character animation, selection, spacing and cleanup with the Babylon.js NullEngine.

## Optimized executable and installer

```powershell
npm.cmd run tauri -- build --no-bundle
npm.cmd run tauri -- build
```

Outputs:

- `src-tauri\target\release\ai-city.exe`
- `src-tauri\target\release\bundle\nsis\AI City of My Computer_0.5.0_x64-setup.exe`

The installer is unsigned unless Samay supplies a valid code-signing certificate.

## Isolated runtime test

The included test overlay uses identifier `com.samay.ai-city-organized-test`, separate from production data:

```powershell
npm.cmd run tauri -- build --config src-tauri/tauri.test.conf.json --no-bundle
src-tauri\target\release\ai-city.exe
```

Do not claim this identifier as a clean-machine test. It is only for protecting `%APPDATA%\com.samay.aicity` during development.

## Assemble v0.5.0

Commit the exact source first because the source archive is generated from `HEAD`, then run:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\Build-Release.ps1
```

Outputs are isolated from v0.1.1 under `releases\v0.5.0`:

- `AI-City-of-My-Computer-Setup-v0.5.0.exe`
- `AI-City-of-My-Computer-Portable-v0.5.0.zip`
- `AI-City-of-My-Computer-Source-v0.5.0.zip`
- `SHA256SUMS.txt`

The script does not overwrite the existing root v0.1.1 files or their checksum file.

## Verify release files

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\Test-Release.ps1
```

The test validates required files, exactly three SHA-256 entries, portable extraction/documents, source structure/version/exclusions, and Authenticode status.

For a future clean Windows 10 or Windows 11 x64 machine:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\Test-CleanMachine.ps1
```

The script prepares a result record, but its listed manual checks still require a tester. Do not claim clean Windows coverage until those checks are actually completed.

For a current-machine stability observation:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\Test-Soak.ps1 `
  -Executable .\src-tauri\target\release\ai-city.exe `
  -Minutes 30 `
  -OutputPath .\reports\v0.5.0-soak-result.json
```
