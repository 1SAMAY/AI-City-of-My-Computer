# AI City of My Computer

AI City turns installed Windows applications into a private, interactive cyberpunk city. Version 0.1.1 adds a deterministic organized-city layout while retaining the complete v0.1.0 renderer as a fallback.

The application uses transparent rule-based classification, visualization, and performance decisions. It contains no machine-learning model, cloud AI, external AI API, login, telemetry, analytics, remote database, or runtime download.

Publisher: **Samay**

Platform: **Windows 10/11 x64**

Current version: **0.1.1 (unsigned)**

## Version 0.1.1 highlights

- Builds a connected city grid before placing applications: 416 straight road segments, 249 intersections, 160 blocks, and 1,264 application plots.
- Places every organized building on a validated road-side plot with bounded setback, spacing, height, and road-facing entrance rotation.
- Adds thin-instanced roads, sidewalks, curbs, lane markings, crosswalks, traffic signals, district signs, and 1,512 deterministic streetlight sites.
- Uses reliable Win32 `EstimatedSize` metadata, when available, to calculate bounded building volume and height. Missing sizes use a documented neutral fallback.
- Preserves saved building structure and plot across application updates. Uninstall archives the identity and plot; a reliable reinstall can restore it.
- Updates process activity by changing existing materials only; it does not move buildings or rebuild roads.
- Centralizes Eco, Balanced, and High quality profiles. Streetlights share meshes/materials and use at most 0, 4, or 8 nearby real lights.
- Records privacy-bounded frame diagnostics, including moving-average FPS, frame time, draw calls, active meshes/lights, triangles, memory when WebView2 exposes it, and city-object count.
- Stops rendering while minimized and reduces local process monitoring from 5 seconds to 30 seconds until restore.
- Migrates only after an explicit confirmation and local backup. Invalid organized data safely falls back to the retained v0.1.0 layout.

The existing Win32/packaged discovery, conservative filtering, reliable-only process matching, application classification, search, filters, privacy modes, cameras, SQLite storage, backups, diagnostics, and offline boundary remain in place.

## Organized layout behavior

Fresh profiles start with the organized grid. Existing v0.1.0 data remains on the legacy renderer until the user chooses **Organized grid** and confirms **Regenerate Organized City**. The transaction exports a backup, generates and validates in memory, saves only after success, and keeps the complete legacy layout for rollback.

The generator is deterministic for the same stable application identities and saved plan. Unknown processes stay Unknown; the layout layer never guesses identity or changes the native classification result.

Architecture details:

- [City layout architecture](docs/CITY_LAYOUT_ARCHITECTURE.md)
- [Road system](docs/ROAD_SYSTEM.md)
- [Building dimension rules](docs/BUILDING_DIMENSION_RULES.md)
- [Rendering and performance](docs/RENDERING_PERFORMANCE.md)
- [Layout migration](docs/LAYOUT_MIGRATION.md)

## System requirements

- Windows 10 or Windows 11, 64-bit only
- Microsoft Edge WebView2 Runtime
- WebGL 2-capable GPU recommended

The release is unsigned because no code-signing certificate was supplied. Windows SmartScreen may warn. The installer does not download WebView2; repair or install WebView2 separately if the Windows runtime is missing or damaged.

## Release files

The `releases` directory contains:

- `AI-City-of-My-Computer-Setup-v0.1.1.exe`
- `AI-City-of-My-Computer-Portable-v0.1.1.zip`
- `AI-City-of-My-Computer-Source-v0.1.1.zip`
- `SHA256SUMS.txt`

Verify the checksums before running a downloaded executable. See [release notes](RELEASE_NOTES.md) and the honest [test report](TEST_REPORT.md).

## Run from source

Install Node.js 20 or newer, Rust stable with the MSVC toolchain, Microsoft C++ Build Tools/Windows SDK, and WebView2. Then run:

```powershell
git clone https://github.com/1SAMAY/AI-City-of-My-Computer.git
cd AI-City-of-My-Computer
npm.cmd ci
npm.cmd run tauri dev
```

Build-time internet access may be needed for the approved Node, Rust, Tauri, Babylon.js, or Windows toolchain dependencies. The built application works offline.

## Verify and build

```powershell
npm.cmd run check
cargo test --manifest-path src-tauri/Cargo.toml live_inventory_smoke -- --ignored --nocapture
npm.cmd run tauri build
```

Detailed, reproducible commands are in [BUILD.md](BUILD.md).

## Local data and privacy

Settings and layouts are stored in `%APPDATA%\com.samay.aicity\ai-city.db`. SQLite is bundled; no database service is needed. Physically corrupt databases are renamed to `ai-city.corrupt-<timestamp>.db` before a clean local database is created.

**Backup City** and **Export Diagnostics** write user-requested JSON files below `%APPDATA%\com.samay.aicity\exports`. Diagnostic exports exclude application names, publishers, versions, process names, and paths.

Discovery is read-only. AI City does not launch, uninstall, update, or alter installed applications or the registry.

## Repository map

```text
src/                    TypeScript UI, city planning, and Babylon renderer
src-tauri/src/          Rust inventory, monitoring, storage, and exports
docs/                   v0.1.1 audit, architecture, migration, and QA plans
reports/                Current-PC evidence and historical milestone reports
releases/               Installer, portable/source archives, and checksums
scripts/                Build, release-integrity, clean-machine, and soak checks
BUILD.md                Reproducible Windows build and packaging instructions
TEST_REPORT.md          Honest v0.1.1 verification and limitations
USER_GUIDE.md           End-user controls, migration, and privacy behavior
```

## Source license status

This repository is intended to remain private during initial development. No project source license has been selected, so the source is not licensed for redistribution. Select an appropriate open-source or source-available license before making the repository public. Third-party terms are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
