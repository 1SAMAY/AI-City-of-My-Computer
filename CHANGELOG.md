# v0.5.0 · Local preview

Open **Live insights** in the top bar. Performance ranks processes and flags sustained growth. Network maps public TCP connections locally. Storage compares drive capacity and can watch one local folder at a time. See the user guide for privacy settings and sampling limits. This build is unsigned.

# Changelog

All notable project changes are recorded here.

## [0.4.0] — Living City preview

- Added CPU and RAM maps, top app rankings, trend charts and bounded local session replay.
- Added one-shot Windows voice commands and expanded the offline typed assistant.
- Added rolling wheel details, braking lights, acceleration, intersection reservations and checks for pedestrians when driving.
- Added park visits, benches, layered trees, fountains, flowers, umbrellas, bags and smoother pedestrian turns.
- Limited backdrop rendering to 30 FPS and primed the first CPU reading.

## [0.3.2] — Living City preview

- Refined faces, hairstyles, hands, clothing, footwear and joint movement.
- Fixed accumulating pose offsets and added a repeated-animation regression test.

## [0.3.1]

- Added detailed close-up pedestrians, contact shadows and a closer follow camera.

## [0.3.0]

- Added hardware landmarks, weather, local solar lighting, signal phases and crossings.
- Added driving, drone exploration, GPS, office interiors, a local assistant and process graphs.

## [0.2.0–0.2.4]

- Introduced individual city blocks, live resource lighting, vehicle routes and process pedestrians.
- Added optional Chrome completion tracking, flight replay and interactive inspectors.
- Updated street navigation, building geometry and camera controls.

## [0.1.2] - 2026-07-21

### Added

- `separated-square-plots-v1`, with one normal application per unique 9.5 × 9.5 square plot and up to eight normal plots per road-bounded block.
- Logical plot coordinates, stable application assignment, road-facing side, center, entrance, occupancy, and validation metadata.
- Thin-instanced square plot surfaces, borders, and occupied-plot access paths.
- Auto, 50%, 67%, 75%, 85%, 100%, and Native live render-resolution modes.
- 30/60/90/120/144/165/240 FPS, Display Refresh, and Unlimited live frame-rate modes.
- 1% low FPS, visible-mesh, shadow-caster, render-scale, quality, display-rate, and FPS-mode diagnostics.
- Sustained, cooldown-controlled Auto render scaling with cap-aware performance targets.
- Square-plot, scale, validation, migration, fallback, frame-cap, and adaptive-resolution executable checks.

### Changed

- Fresh profiles start on the separated square-plot engine. Existing v0.1.1 profiles are not moved automatically.
- Large-display UI rails and controls use bounded responsive sizing.
- City validation now rejects invalid/zero geometry, overlapping blocks/plots, mismatched identities, road/plot collisions, and v0.1.2 streetlights inside plots or road lanes.
- Release packaging writes to `releases/v0.1.2`, preserving every existing v0.1.1 artifact and checksum.

### Preserved

- The complete v0.1.1 organized plan and renderer path remain selectable and are the first fallback for a rejected v0.1.2 plan.
- The complete v0.1.0 legacy layout remains selectable and retained in schema version 2.
- Stable IDs, reinstall aliases, discovery, hidden-component rules, Unknown-process policy, cameras, selection, privacy, local SQLite persistence, minimized suspension, offline operation, and unsigned-release policy.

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
