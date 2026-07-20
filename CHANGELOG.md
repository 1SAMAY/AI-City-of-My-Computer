# Changelog

All notable project changes are recorded here.

## [0.1.1] - 2026-07-20

### Added

- Deterministic `organized-grid-v1` road, intersection, block, plot, entrance, crossing, traffic-prop, and streetlight planning.
- Central city-dimension and render-quality configuration modules.
- Installed-size-based procedural building dimension and district-style resolver.
- Thin-instanced organized environment renderer and bounded real-light pool.
- Frame-time, FPS-average, draw-call, active-mesh/light, triangle, memory, and object-count diagnostics.
- Versioned layout document, confirmed organized regeneration, pre-change backup, validation, and legacy fallback.
- Scale, geometry, quality-profile, building-dimension, migration, and fallback executable tests.
- v0.1.1 architecture, road, dimension, performance, migration, and manual-QA documentation.

### Changed

- Inventory adds nullable, bounded Win32 installed-size metadata without directory scanning.
- Fresh profiles use the organized city; existing v0.1.0 profiles remain legacy until confirmed migration.
- Inventory refresh reconciles organized building meshes incrementally without rebuilding roads.
- Quality modes now control organized detail, streetlight distance/count, and High-only shadows from one profile table.
- Product/package metadata reports version 0.1.1.

### Preserved

- Stable application IDs and reliable alias restoration.
- Win32 and Microsoft Store/packaged discovery and hidden-component policy.
- Reliable-only active-process matching; unmatched and ambiguous processes remain Unknown.
- Search, filters, details, privacy modes, free-fly/walk/tour cameras, local SQLite storage, backups, diagnostics, and offline boundary.
- Complete v0.1.0 city renderer as a selectable fallback.

### Security and privacy

- No cloud APIs, login, telemetry, analytics, remote database, machine-learning model, or runtime dependency download.
- Unsigned binaries remain clearly identified.

## [0.1.0] - 2026-07-20

- Initial stable Windows 10/11 x64 release with offline application discovery, stable procedural buildings, process activity, local persistence, privacy controls, three camera modes, quality modes, diagnostics, installer, and portable package.
