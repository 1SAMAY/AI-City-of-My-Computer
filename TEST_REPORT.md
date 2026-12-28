# v0.5.0 local preview checks

- Manually opened the optimized Windows executable and verified process rankings, live network map, drive capacity bars and default-off folder selection. Duplicate comparison used synthetic fixtures only.
- Windows Rust tests passed, including live inventory run separately, IP lookup boundaries, TCP table sampling and synthetic duplicate comparisons. Clippy passed with warnings denied.
- TypeScript, frontend layout tests and Babylon NullEngine checks passed. Added cases for growth across PID reuse, spikes, ambiguous moves, additions, edits and removals.
- Per-connection speeds depend on Windows counters. No guaranteed frame rate, proven memory-leak diagnosis or complete file event history.

# Living City v0.4.0 local preview checks

| Check | Result |
| --- | --- |
| TypeScript and production frontend build | Passed |
| Frontend checks | 13 groups passed |
| Rust tests including live inventory | 20 passed |
| Clippy with warnings denied | Passed |
| Babylon.js NullEngine | Passed animation repeatability, selection, pedestrian spacing, traffic and wheel checks |
| History | Passed compaction, privacy filtering, thresholds and clearing |
| Windows desktop development preview | Checked both heatmaps, ranking selection, replay, return to live, park view and app charts |

Voice input was not tested with a microphone. Long-duration FPS, a clean Windows installation and complete collision avoidance remain unverified. See [Build and test](BUILD.md) for the commands.

---

# Living City v0.3.2 preview checks

Local Windows development checks for this source update

| Check | Outcome |
| --- | --- |
| TypeScript and Vite production build | Passed |
| Frontend test groups | 13 passed |
| Rust suite with live inventory enabled | 20 passed |
| Clippy with warnings denied | Passed |
| Babylon.js NullEngine | Passed character pose repeatability, picking, 500-process spacing, geometry and traffic checks |
| Windows desktop preview | Opened Processes, followed a live process and inspected the animated pedestrian and resource panel |

For reproduction steps, see [Build and test](BUILD.md). These checks cover the local development build. Clean installation, long-duration performance, full feature coverage and sustained FPS remain unverified for this preview.

---

## Archived results

# AI City of My Computer v0.1.2 Test and Performance Report

Test date: **2026-07-21**

This report separates executed evidence from targets and unexecuted checks. It does not claim clean-machine, controlled-resolution, or long-duration v0.1.2 coverage that was not performed.

## Test system

- Windows 11 Home Single Language, x64, build 26200
- AMD Ryzen 7 7445HS, 6 physical / 12 logical cores
- 15.3 GB visible RAM
- AMD Radeon 740M Graphics and NVIDIA GeForce RTX 3050 Laptop GPU
- Isolated runtime window: approximately 1450 × 825
- Isolated Tauri identifier: `com.samay.ai-city-organized-test`

The isolated identifier has its own `%APPDATA%` directory. Production `%APPDATA%\com.samay.aicity` and the v0.1.1 release files were not changed.

## Automated source verification

`npm.cmd run check`: **PASS**

- Production TypeScript/Vite build: pass; 506 modules transformed.
- Frontend executable check groups: 13 passed.
- Rust unit tests: 17 passed, 0 failed; one current-Windows inventory smoke intentionally ignored by default.
- Rust Clippy with `-D warnings`: pass.
- Vite emitted a non-failing Babylon main-chunk warning: 1,372.28 kB minified / 336.24 kB gzip.

Coverage includes legacy restoration, monitoring recovery, cameras, landmarks, initial/adaptive quality, render-scale math, FPS caps, 1% low calculation, cap-aware adaptive cooldowns, shortcuts, central measurements/profiles, installed-size mapping, organized/separated generation, deterministic layouts, block/plot/building/road/streetlight validation, reinstall restoration, schema migration, and fallback.

## Deterministic scale generation

The pure separated-square generator completed every requested scale. Timing includes complete generation and validation and varies with host load.

| Applications | Time |
| ---: | ---: |
| 10 | 109.4 ms |
| 25 | 76.9 ms |
| 50 | 94.1 ms |
| 100 | 91.3 ms |
| 250 | 134.3 ms |
| 500 | 135.9 ms |
| 1,000 | 199.6 ms |

All generated plans validated, placed every app, used one unique square plot per app, and stayed below the 5-second test ceiling. Identical inputs produced byte-identical plans. This proves logical planning for 1,000 applications, not a 1,000-building Babylon runtime benchmark.

An 86-app synthetic v0.1.2 plan contained 416 roads, 249 intersections, 160 road-bounded blocks, 1,264 normal square plots, two reserved landmark plots, 1,506 streetlight placements after plot/entrance exclusion, and 86 active buildings.

## Layout, identity, and migration

Executed automated results:

- Every normal application plot is 9.5 × 9.5 and records integer logical coordinates.
- Each active application maps to exactly one unique occupied plot and the plot maps back to that application ID.
- Plot/block centers, road-facing sides, entrances, bounds, setbacks, height limits, spacing, finite coordinates, and nonzero geometry validate.
- Blocks and plots do not overlap; roads do not cross plots/buildings; v0.1.2 streetlights do not enter plots, entrances, or road lanes.
- App removal archives its building/plot identity. A reliable alias reinstall restores the former logical plot when available.
- Migration from `organized-grid-v1` to `separated-square-plots-v1` keeps the logical plot ID where possible and recomputes only geometry that must fit the square boundary.
- Schema v2 round-trips the legacy, v0.1.1 organized, and v0.1.2 separated plans together.
- Corrupt separated data is rejected and selects the retained v0.1.1 organized plan. Corrupt organized data still falls back to legacy.

## Current-PC runtime checks

Executed on an optimized Tauri build with the isolated identifier:

- Existing isolated v0.1.1 data launched responsive with **Organized grid v0.1.1** selected. No silent migration occurred.
- The existing isolated database was preserved under a backup filename before a clean-profile test.
- Clean-profile launch selected **Separated square plots v0.1.2**, discovered 86 visible applications, showed 10 reliable active matches at capture time, and remained responsive.
- The overview visibly showed multiple separate square plots inside each road-bounded block, with gaps, independent buildings, straight roads, markings, intersections, sidewalks, and access geometry.
- Onboarding reported v0.1.2 and dismissed cleanly using keyboard input.
- Display Refresh showed 144 FPS at the approximately 1450 × 825 isolated window during the visual observation.
- The 30 FPS selector applied live and the visible counter settled near the requested cap in the first candidate observation. That observation exposed Auto resolution evaluating the intentional cap against 60 FPS; the governor was corrected and executable tests now prove a 30 FPS target does not trigger a scale downgrade.
- The first refresh-rate sampler could wait when animation frames were suspended on a locked desktop. A 750 ms fallback was added; a subsequent locked-session launch produced a responsive named window.
- The rebuilt isolated executable started and updated its isolated profile. The final automated desktop session exposed only 40 x 40 WebView shell handles, so its application surface could not be captured reliably. No post-fix 30 FPS visual result is claimed.

Evidence:

- `reports/v0.1.2-baseline.png`
- `reports/v0.1.2-baseline-fixed.png`
- `reports/v0.1.2-square-plots.png`

## Regression boundary

Preserved by source inspection, automated checks, and the current-PC launch where applicable:

- Win32 and packaged app discovery interfaces
- stable version-independent IDs and reliable aliases
- component hiding and Unknown-process behavior
- process monitoring/activity-only material updates
- search/filter/privacy/detail UI
- free-fly, walk, and cinematic controls
- local SQLite storage, recovery, backup, and diagnostics commands
- Eco/Balanced/High profiles
- exact render-loop stop while minimized and low-frequency monitoring policy
- no runtime network service/API

The Rust live-inventory smoke was not rerun after the v0.1.2 rendering-only change in the final source gate. Native inventory code was intentionally not modified.

## 4K and DPI verification

Automated math checks passed for 1080p and 4K inputs: Auto selects a lower percentage at 4K; fixed 50% and high-DPI 100% scaling resolve correctly; Native uses the uncapped reported DPR. Large-display CSS uses bounded rails and control heights.

Not executed: physical or virtual 1920×1080, 2560×1440, or 3840×2160 test windows across Windows scaling 100%, 125%, 150%, 175%, and 200%. Therefore sharpness, selection accuracy, and FPS across that matrix are **unverified**, not passed.

## Runtime performance status

Observed current-machine v0.1.2 snapshot:

- approximately 1450 × 825, Balanced, Auto, Display Refresh: 144 FPS visible counter;
- 86 buildings / 10 active at capture time.

The expanded diagnostics schema can record FPS, average, 1% low, frame time, draw calls, active/visible meshes, lights, shadow casters, triangles, optional JS heap, city objects, render scale, quality, FPS mode, and estimated display rate. A final v0.1.2 diagnostic export for Eco/Balanced/High and the full resolution matrix was not captured, so no additional runtime numbers are claimed.

## Release/package status

Executed on the current PC:

- Production x64 NSIS installer build: **PASS**.
- Portable ZIP and source ZIP creation: **PASS**.
- Portable and source ZIP extraction/content validation: **PASS**.
- SHA-256 manifest completeness and hash re-verification: **PASS**.
- Installer and portable executable Authenticode status: **NotSigned**, as intended without a certificate.

Not executed: launch/install/uninstall of the production-identity package. The optimized isolated-identity executable was used for runtime checks so the current user's production data was not changed. Git tag and GitHub release remain pending at this report revision.

v0.1.2 will be written under `releases/v0.1.2`; existing v0.1.1 release files and root `SHA256SUMS.txt` remain unchanged.

## Not executed / unverified

- Dedicated clean Windows 10 x64 install, offline launch, and uninstall.
- Dedicated clean Windows 11 x64 install, offline launch, and uninstall.
- Production-identity installer/portable launch and uninstall on the development PC; archive extraction and contents passed.
- Full resolution/DPI/FPS matrix on physical displays.
- 300/500/1,000-building Babylon runtime benchmarks; logical generation only.
- Rapid real process start/stop and real application install/uninstall during this v0.1.2 pass.
- Repeated minimize/restore, search/filter, district navigation, scale, and quality stress loops on the final package.
- Post-fix visual confirmation of the 30 FPS cap; executable governor/cap tests passed, but the final application surface was unavailable to the capture session.
- 30-minute camera run, 60-minute idle run, or extended v0.1.2 stability run.
- GPU context-loss recovery injection.
- Dedicated screen-reader verification.
- Signed-install/SmartScreen reputation testing; builds are intentionally unsigned.

## Known limitations

- Installed size is usually reliable only for Win32 entries with bounded `EstimatedSize`; packaged/missing values use a neutral design input.
- Auto resolution uses CPU/RAM quality guidance and measured render behavior, not a stable browser GPU capability API.
- Display-refresh estimation falls back to 60 Hz when animation frames are unavailable and software caps can vary slightly with compositor timing.
- Native resolution can be expensive on high-DPI/4K displays; it is never forced automatically.
- The separated layout has 1,264 normal plots. Excess input fails safely instead of overlapping or sharing.
- Backup export exists, but there is no in-app restore/import action.
- Clean-machine, controlled-resolution, long-soak, and high-scale runtime claims remain unverified as listed above.
