# AI City of My Computer

AI City turns installed Windows applications into a private, interactive cyberpunk city. Version 0.1 uses transparent rule-based classification and activity matching—no machine learning, cloud APIs, login, telemetry, analytics, or remote database.

This repository contains the complete version 0.1 scope. The broader product vision remains incremental; later versions may add richer districts, cameras, landmarks, and performance controls without weakening the offline or identity-safety rules.

Development follows the gated [15-day completion roadmap](ROADMAP.md). Build instructions are in [BUILD.md](BUILD.md), and honest verification results are in [TEST-REPORT.md](TEST-REPORT.md).

## What works now

- Discovers traditional Win32 applications from Windows uninstall registry entries.
- Discovers launchable Microsoft Store/packaged applications through the native Windows Package Manager API.
- Reconciles a Win32 registration with a Store package only when the registry explicitly reports the same `PackageFamilyName`. Similar names or publishers alone never trigger a merge.
- Hides known runtimes, redistributables, updates, drivers, frameworks, helpers, and system components by default.
- Gives each application a stable, version-independent ID and retains its building location locally after uninstall, ready for a later reinstall.
- Derives height, footprint, rotation, and one of four procedural tower forms deterministically from that stable ID. Saved forms remain unchanged across refresh, update, uninstall, and reliable reinstall restoration.
- Places new buildings in deterministic category districts and renders a deterministic neon road route from every district to the system core. Existing saved district placement never moves merely because a later classification changes.
- Stores settings and the stable building-layout archive in a bundled local SQLite database. Existing WebView localStorage data migrates once; invalid JSON is archived and a corrupt database is quarantined before a clean replacement is created.
- Marks a building active only when a running executable has a reliable exact-name or install-path match. Everything else remains `Unknown`.
- Leaves equal process matches Unknown. Exact executable evidence wins over install roots, and the most specific unambiguous root wins over a broader root.
- On an activity-monitoring failure, clears stale active glows and counts, labels the sample unavailable, keeps the static city usable, retries automatically, and reports recovery after the next successful sample.
- Renders a procedural neon city with a free-fly camera, selectable buildings, application search, district filters, active-only filtering, privacy modes, and Eco/Balanced/High quality modes.
- Provides a keyboard-accessible first-person walk mode with WASD/pointer controls, gravity, collisions against the ground and application buildings, invisible city-edge boundaries, and an explicit button or `Esc` exit.
- Provides a deterministic 30-second local cinematic orbit that can be stopped explicitly and cancels immediately on keyboard, pointer, wheel, selection, or camera-mode input. The tour is disabled while Reduced motion is enabled.
- Adds two original premium procedural landmarks: the magenta Neon Arena for Gaming and the cyan stacked Code Spire for Development. They use only Babylon primitives and locally defined materials—no copied artwork or external asset.
- Probes total RAM and processor counts locally at startup. A first-run automatic setting conservatively selects Eco below 8 GB RAM or 4 logical processors and Balanced otherwise; High is never selected without GPU evidence. Any saved or newly selected manual mode always wins.
- While quality remains automatic, sustained performance below 45 FPS lowers one mode after eight samples. Recovery requires 30 healthy samples, changes only one step at a time, and never exceeds the hardware recommendation. Manual quality choices disable adaptation.
- Stops the Babylon.js render loop when the window is minimized and reduces activity sampling from 5 seconds to 30 seconds.
- Provides first-run onboarding, visible keyboard focus, native keyboard controls, and privacy/help guidance that can be reopened at any time.
- Creates user-requested city backups and privacy-bounded diagnostic reports as local JSON files under the application data folder. Export types, paths, JSON structure, and size are validated by the native boundary.
- Works offline after installation and reads system inventory without modifying applications or the registry.

## System requirements

- Windows 10 or Windows 11, 64-bit
- WebView2 Runtime (included with current Windows 10/11 installations and managed by Windows)
- A GPU capable of WebGL 2 is recommended

The installer is unsigned. Windows may display a SmartScreen warning until a valid code-signing certificate is provided. The installer never downloads WebView2; if it is missing or damaged, install or repair it separately before using AI City offline.

## Version 0.1 deliverables

The `releases` folder contains the unsigned x64 NSIS installer, portable ZIP, and SHA-256 checksums. The portable ZIP includes the optimized executable plus this README, build instructions, release notes, test report, third-party notices, and user guide. See [RELEASE_NOTES.md](RELEASE_NOTES.md) for the release summary.

## Run from source

Install these development prerequisites first:

- Node.js 20 or newer
- Rust stable with the MSVC toolchain
- Microsoft C++ Build Tools and a Windows SDK
- WebView2 Runtime

Then run in PowerShell:

```powershell
cd "C:\path\to\AI-City"
npm.cmd install
npm.cmd run tauri dev
```

## Verify

```powershell
cd "C:\path\to\AI-City"
npm.cmd run check
```

This compiles the frontend, verifies archived-layout and monitoring recovery behavior, runs the Rust unit tests, and treats Clippy warnings as errors.

## Build

Create an optimized executable without an installer:

```powershell
npm.cmd run tauri build -- --no-bundle
```

Create the unsigned NSIS installer:

```powershell
npm.cmd run tauri build
```

Build-time internet access may be required for approved Node, Rust, Tauri, or installer dependencies. The built application does not make runtime network requests.

## Local data and privacy

Settings and the building-layout archive are JSON values stored in `%APPDATA%\com.samay.aicity\ai-city.db`. SQLite is compiled into the application, so no database service or runtime download is needed. On the first Day 2-or-newer launch, valid values from the previous WebView localStorage are migrated once and then removed from that store. Invalid values are retained in a local recovery table; a physically corrupt database is renamed to `ai-city.corrupt-<timestamp>.db` before a fresh database is created.

Uninstalling an application removes it from the active inventory but does not delete its saved location. Use the privacy selector to show full names, reveal names only on selection, or display generic labels.

The discovery code is read-only. It does not uninstall, launch, update, or alter applications.

## Project structure

```text
src/                    TypeScript UI and Babylon.js city
src-tauri/src/          Rust inventory and process matching
src-tauri/icons/        Original AI City icon sources
reports/                Verified checkpoint report and UI evidence
releases/               Installer, portable ZIP, and checksums
scripts/                Release integrity, clean-machine, and soak checks
BUILD.md                 Reproducible Windows build instructions
ROADMAP.md               Gated 15-day completion plan
TEST-REPORT.md           Honest test, performance, and limitation report
USER_GUIDE.md           End-user controls and privacy behavior
```

## Scope and licensing

Publisher: **Samay**

The repository is intended to remain private during initial development. No open-source license has been selected, so the source is not licensed for redistribution yet. Choose an appropriate open-source or source-available license before making the repository public.

See [USER_GUIDE.md](USER_GUIDE.md) for operation and [reports/CHECKPOINT-01.md](reports/CHECKPOINT-01.md) for verified results, known limits, and deferred milestones.
