# Day 02 - SQLite Persistence and Recovery

- Date: 2026-07-17
- Starting commit: `22f99c5` (`Document Day 1 baseline (#1)`)
- Target: Windows 10/11 x64
- Product version: 0.1.0 development checkpoint

## Objective

Move settings and the stable building-layout archive from WebView localStorage to a recoverable offline SQLite database without changing the existing JSON models.

## Implementation

- Added one bundled SQLite database at `%APPDATA%\com.samay.aicity\ai-city.db`; no database service or runtime download is required.
- Kept the existing settings and layout JSON shapes in a two-key state table.
- Added a transaction-backed, one-time migration marker. Valid legacy values are inserted only when a key is absent, and browser keys are removed only after normalized SQLite writes succeed.
- Refused invalid JSON writes. Invalid legacy or stored JSON is retained in a local recovery table and ignored by the active state.
- Quarantined a physically corrupt database as `ai-city.corrupt-<timestamp>.db`, including SQLite sidecar files when present, before creating a fresh database.
- Retained localStorage only as a visible emergency fallback when SQLite cannot be read or written.

## Verification evidence

| Check | Result |
| --- | --- |
| `npm.cmd run check` | Pass |
| Rust tests | 12 passed, 0 failed, 1 explicit live-inventory test ignored |
| New storage tests | 5 passed: one-time migration, restart persistence, invalid legacy recovery, physical corruption recovery, invalid-write rejection |
| Clippy with warnings denied | Pass |
| Optimized desktop build | Pass (`tauri build --no-bundle`) |
| Live migration | Pass: previous High quality setting and 208 archived positions loaded from the Day 1 profile |
| Legacy browser cleanup | Pass: both previous localStorage keys were absent after confirmed SQLite writes |
| Full-process restart | Pass: test change to Eco survived exit/relaunch; database still held 208 positions |
| Live city regression | Pass: 85 applications mapped; UI reported 144 FPS in Eco during the restart check on this PC |
| Pre-test preference restoration | Pass: quality returned to High after testing |

The live checks used the current development PC and the optimized executable. They prove the Day 2 persistence path on this machine, not on every Windows/GPU combination. Formal 1920x1080 performance, clean Windows 10/11, installer, and portable-package testing remain Day 14-15 work. The published checkpoint installer and portable ZIP were not replaced by this source-only daily milestone.

## Day 2 gate

- [x] Settings survive a full application restart.
- [x] Stable layout and archived locations survive a full application restart.
- [x] Existing localStorage state migrates once and is not re-imported later.
- [x] Invalid JSON is archived and safely ignored.
- [x] A physically corrupt SQLite file is quarantined and replaced.
- [x] Build, tests, lint, optimized desktop startup, and live city regression pass.
- [x] Documentation describes the data path, migration, fallback, and recovery behavior.

Day 2 is complete. Day 3 begins with evidence-based Win32/Store deduplication and uninstall/reinstall location restoration.
