# Day 01 - Baseline Audit

- Date: 2026-07-16
- Starting commit: `ae576e2` (`Initial AI City vertical slice`)
- Target: Windows 10/11 x64
- Product version: 0.1.0 development checkpoint

## Objective

Establish a reproducible baseline, lock the non-negotiable product decisions, and rank the remaining work before adding more features.

## Baseline evidence

| Check | Result |
| --- | --- |
| TypeScript and Vite production build | Pass |
| Rust unit tests | 7 passed, 0 failed, 1 live test ignored by default |
| Clippy with warnings denied | Pass |
| Published installer checksum | Match |
| Published portable ZIP checksum | Match |
| Runtime network-call source scan | No matches |
| Unfinished-code marker scan | No TODO/FIXME/HACK or unimplemented markers in app source |
| Repository at start | Clean and synchronized with `origin/main` |

The existing GUI, live-inventory, minimized-render, portable-launch, and working-set evidence remains in [CHECKPOINT-01.md](CHECKPOINT-01.md). Day 1 did not rerun hardware-dependent GUI measurements because no application behavior changed.

## Decisions locked

- Fully offline at runtime: no cloud API, login, telemetry, analytics, remote database, or runtime download.
- Read-only system behavior: no uninstall, process control, registry write, arbitrary shell execution, or application modification.
- Rule-based intelligence only for v0.1; no machine-learning model claim.
- Unmatched or ambiguous processes remain Unknown.
- Win32 and packaged applications are supported; system components, updates, drivers, runtimes, redistributables, and helpers stay hidden by default.
- Stable building identity and archived location survive updates and support reinstall restoration.
- Interface remains English-only for v0.1; releases remain unsigned without a certificate.

## Ranked remaining work

### P0 - Required before the v0.1 release candidate

1. Replace localStorage-only layout/settings with recoverable SQLite persistence and a one-time migration.
2. Reconcile reliable Win32/Store duplicates and prove uninstall/reinstall location restoration.
3. Add monitoring failure handling while keeping uncertain processes Unknown.
4. Add first-person and cinematic cameras with reduced-motion behavior.
5. Add a local hardware probe and a stable adaptive performance governor.
6. Run formal performance, soak, portable, installer, offline, and clean-machine testing where hardware is available.

### P1 - Product quality

1. Expand deterministic building forms, roads, districts, and original Gaming/Development landmarks.
2. Improve onboarding, keyboard navigation, accessibility, diagnostics, and local backup/export.
3. Add bounded failure diagnostics for persistence, monitoring, and rendering initialization.

### P2 - External or pre-publication work

1. Select a license before changing the repository from private to public.
2. Code-sign only after a valid certificate is provided.
3. Broaden the performance matrix when additional representative computers are available.

## Day 1 gate

- [x] Current source builds and passes automated checks.
- [x] Existing published artifacts match their SHA-256 manifest.
- [x] Offline/read-only boundaries were rechecked.
- [x] Remaining work is ranked by release impact.
- [x] Every remaining day has a concrete exit gate in [ROADMAP.md](../ROADMAP.md).

Day 1 is complete. Day 2 begins with the smallest persistent SQLite slice: settings, stable layout, migration, and corrupt-data recovery.
