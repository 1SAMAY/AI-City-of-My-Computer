# AI City 0.1 Test and Performance Report

Test date: **2026-07-20**

## Current development PC

- Windows 11 Home Single Language, 64-bit, build 26200
- AMD Ryzen 7 7445HS, 6 cores / 12 logical processors
- 15.3 GB visible RAM
- AMD Radeon 740M Graphics and NVIDIA GeForce RTX 3050 Laptop GPU

## Automated results

- Production TypeScript/Vite build: pass
- Frontend executable checks: 7 passed
- Rust unit tests: 16 passed, 0 failed, 1 live inventory test intentionally ignored by the default suite
- Explicit live inventory smoke: pass on this PC; 86 visible apps, 47 Win32, 39 packaged, 380 hidden components, no warnings
- Rust Clippy with warnings denied: pass
- Runtime network/write-boundary source audit: pass
- Installer runtime-download boundary: pass; Tauri `webviewInstallMode` is explicitly `skip`
- Packaged runtime observation: zero TCP connections during the current-PC soak

## GUI and performance evidence

Optimized milestone GUI smoke tests on this PC recorded 143–144 FPS in High mode at approximately 1450×825 through Days 5–10. The Day 10 capture recorded 136 FPS immediately after a live quality-setting change. Walk collision, tour cancellation, reduced motion, deterministic layout, landmarks, selection, minimize/restore, and manual quality behavior were exercised during those milestones.

These measurements are observations on one PC, not a hardware-wide guarantee. A controlled 1920×1080 benchmark and a separate low-end Eco/30 FPS measurement were not available and are **unverified**. The application exposes Eco mode and a conservative adaptive governor, but this report does not convert those targets into unsupported claims.

## Soak and packaged release

The packaged executable completed a 30-minute current-PC soak with 180 samples and no premature exit. Main-process working set was 44.6 MB initially, 12.2 MB finally, and 44.7 MB at maximum. This is a stability observation, not a controlled whole-process-tree memory benchmark. The machine-readable result is in `reports/soak-result.json`; release hashes and portable contents are checked by `scripts/Test-Release.ps1`.

## Clean-machine limitation

Dedicated clean Windows 10 and clean Windows 11 machines were not available. Installation, portable launch, offline launch, and uninstall behavior on those clean targets are therefore **unverified**, not passed. `scripts/Test-CleanMachine.ps1` prepares a repeatable future test and records the exact OS build plus the remaining manual checks.

## Known limitations

- Version 0.1 is unsigned; Windows SmartScreen may warn.
- GPU capability is not probed, so automatic startup never selects High.
- Microsoft Store and registry metadata vary between applications; ambiguous identity remains Unknown by design.
- Building restoration depends on Windows exposing the same stable package/registry identity after reinstall.
- The main Babylon.js bundle is about 1.2 MB minified (about 295 KB gzip); Vite reports a non-failing chunk-size warning.
- Optional Babylon.js texture-loader chunks contain upstream decoder CDN fallback strings. AI City invokes no texture loader, the CSP blocks external origins, and the packaged process produced no TCP connection.
- Dedicated screen-reader testing was not available.
- Version 0.1 exports city backup JSON but does not provide an in-app restore/import control.
