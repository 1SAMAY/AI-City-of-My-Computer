# Day 14 — Release QA

Status: **Complete — 2026-07-20**

## Completed gates

- Current development PC environment recorded in `TEST-REPORT.md`.
- `npm.cmd run check` passes with 7 frontend checks and 16 native tests.
- Explicit live Windows inventory smoke passes.
- Repeatable release-integrity, clean-machine, and timed soak scripts are included under `scripts/`.
- A Windows GitHub Actions workflow runs the source gate on pull requests and `main`.
- The packaged executable completed a 30-minute current-PC soak: 180 samples, no premature exit, 44.6 MB initial / 12.2 MB final / 44.7 MB maximum main-process working set.
- A live observation during the packaged soak found zero TCP connections owned by the application process tree.
- The installer and portable package are unsigned as planned; release integrity, hashes, and required portable contents pass `scripts/Test-Release.ps1` after the final build.
- `scripts/Test-CleanMachine.ps1` passes its current-PC preflight and records the future manual checks without claiming that they were performed.

The soak measures the packaged application's stability and main-process working set on this PC. It is not a controlled whole-process-tree memory benchmark or a substitute for the unavailable clean-machine and 1920×1080 tests.

## Honest limitation

Clean Windows 10 and Windows 11 machines were unavailable. Their installer, portable, offline, and uninstall checks remain unverified; the prepared script must be run there in the future.
