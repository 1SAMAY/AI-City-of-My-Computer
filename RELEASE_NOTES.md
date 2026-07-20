# AI City of My Computer v0.1.1 - Organized City Update

Release date: **2026-07-20**

Publisher: **Samay**

Platform: **Windows 10/11 x64**

Signature: **Unsigned**

## What changed

- Added an optional deterministic organized layout with connected straight roads, planned blocks, typed application plots, setbacks, and road-facing entrances.
- Added procedural sidewalks, curbs, lane markings, crosswalks, traffic signals, district signs, and evenly spaced streetlights.
- Added reliable installed-size-based building dimensions with logarithmic normalization and safe plot/district limits.
- Added district-specific procedural building styles and quality/distance-controlled detail.
- Centralized all city measurements and Eco/Balanced/High rendering profiles.
- Added shared thin-instance street geometry, a capped nearby real-light pool, High-only bounded shadows, and incremental application updates.
- Added moving-average frame diagnostics and cooldown-based rule-driven adaptive quality.
- Added schema version 2 and `organized-grid-v1` with confirmation, backup, validation, save-after-success, and legacy rollback.

## Preserved behavior

Application discovery, stable identities, conservative hidden-component filtering, Win32/packaged support, reliable-only process matching, Unknown handling, existing application classification, privacy modes, search/filters, selection/details, free-fly/walk/cinematic cameras, SQLite recovery, backup/diagnostic exports, minimized rendering suspension, and offline operation remain available.

Existing v0.1.0 layouts are not silently repositioned. They stay on the legacy renderer until the user explicitly confirms organized regeneration. The legacy data remains embedded for rollback after migration.

## Distribution

- `AI-City-of-My-Computer-Setup-v0.1.1.exe`
- `AI-City-of-My-Computer-Portable-v0.1.1.zip`
- `AI-City-of-My-Computer-Source-v0.1.1.zip`
- `SHA256SUMS.txt`

Verify SHA-256 checksums before running downloaded files. The installer and portable executable are unsigned because no code-signing certificate was supplied.

## Privacy and AI statement

AI City works completely offline after installation. Version 0.1.1 contains no machine-learning model, cloud AI, external AI API, login, telemetry, analytics, remote database, or runtime dependency download. Classification, visualization, activity, and quality decisions are local rule-based logic.

## Verification boundary

Automated, packaged, visual, and stability checks are documented in `TEST_REPORT.md`. Dedicated clean Windows 10 and clean Windows 11 machines and a controlled 1920x1080 benchmark rig were unavailable; those results are explicitly unverified and are not claimed as passed.

## Source license status

The repository remains private and no project source license has been selected. The source is not licensed for redistribution. Select an appropriate open-source or source-available license before making the repository public.
