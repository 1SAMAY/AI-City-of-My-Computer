# v0.5.0 · Local preview

Open **Live insights** in the top bar. Performance ranks processes and flags sustained growth. Network maps public TCP connections locally. Storage compares drive capacity and can watch one local folder at a time. See the user guide for privacy settings and sampling limits. This build is unsigned.

# Living City v0.4.0 preview

Select **CPU** or **RAM** to see the new resource maps. Select **History** to replay sampled activity from this session. **City tools** includes a Park shortcut and a single-command microphone control. See the [user guide](USER_GUIDE.md) for all voice phrases and history limits.

The city reconstructs activity from samples. Traffic, crossings and collisions are visual approximations. The people and vehicles use procedural 3D models. Windows speech recognition depends on installed language support and microphone access. The installer and portable build are unsigned and require WebView2. Back up the saved city before upgrading.

---

# Living City v0.3.2 preview

This Windows preview improves pedestrian faces, clothing and joint movement. Select **Processes** and choose a running process to inspect the new model. The animation resets from its original pose each frame to prevent body drift.

## Upgrading from v0.1.2

Back up your city before switching versions. The new layout separates applications into individual blocks, so building positions can change. Settings and layouts use the existing local app data directory. Optional Chrome monitoring can be toggled in Settings.

## Preview limits

The local assistant uses rules. Network activity and service vehicles are estimates. The same furnished room is used for office visits. Live backdrop uses a fullscreen window. Hardware counters depend on Windows sensor support. This source update includes no signed installer.

[Build from source](BUILD.md) · [User guide](USER_GUIDE.md) · [Changes](CHANGELOG.md)

---

## Archived release notes

# AI City of My Computer v0.1.2 — Separated Square Plots Update

Release date: **2026-07-21**

Publisher: **Samay**

Platform: **Windows 10/11 x64**

Signature: **Unsigned**

## What changed

Every normal application can now occupy its own clearly separated square plot. Several plots remain inside each larger road-bounded block, keeping the city dense and readable rather than assigning one oversized block to every app.

Each v0.1.2 plot records a stable plot ID, application ID, logical grid coordinates, block/district, center, rotation, dimensions, maximum height, road-facing side, entrance, and occupancy. Buildings stay individually selectable and retain their own active state, label, details, procedural seed, and reinstall identity.

The renderer adds plot pads, borders, and access paths through three shared thin-instance batches. Existing roads, sidewalks, curbs, markings, intersections, crosswalks, traffic props, district signs, and pooled streetlights remain. Streetlight generation excludes v0.1.2 plots and active entrances.

New display controls apply immediately:

- Render resolution: Auto, 50%, 67%, 75%, 85%, 100%, Native.
- Frame rate: 30, 60, 90, 120, 144, 165, 240, Display Refresh, Unlimited.

Auto resolution considers quality, physical pixel count, recent averaged FPS, and sustained thresholds. It changes one resolution step at a time, waits through a cooldown, and respects intentional low FPS caps. Unlimited can increase heat and power use and may still be synchronized by WebView2 or the display compositor.

## Safe migration

v0.1.1 is immutable. Its release tag, assets, and checksums are not replaced or republished.

Existing v0.1.1 users remain on `organized-grid-v1` until they explicitly choose **Separated square plots v0.1.2** and confirm generation. AI City exports a local backup before generation, validates the candidate in memory, and saves only after success. The saved document retains:

- the v0.1.0 legacy layout;
- the v0.1.1 organized layout; and
- the v0.1.2 separated-square plan.

If the v0.1.2 plan fails validation, AI City falls back to the retained v0.1.1 organized plan, then to legacy if necessary. It does not silently overwrite a working city.

## Preserved behavior

Win32 and packaged-app discovery, component hiding, stable identity, reliable-only process matching, Unknown behavior, rule-based classification, installed-size building mapping, search, filters, details, privacy modes, free-fly/walk/tour cameras, SQLite recovery, backups, diagnostics, minimized rendering suspension, and fully offline operation remain available.

## Distribution

Files are under `releases/v0.1.2`:

- `AI-City-of-My-Computer-Setup-v0.1.2.exe`
- `AI-City-of-My-Computer-Portable-v0.1.2.zip`
- `AI-City-of-My-Computer-Source-v0.1.2.zip`
- `SHA256SUMS.txt`

The installer and executable are unsigned because no code-signing certificate was supplied. Verify SHA-256 checksums before use.

## Verification boundary

Automated source checks and an optimized isolated Windows 11 launch were executed. A clean-profile square-plot city and a live 30 FPS setting were observed on the development PC. Dedicated clean Windows 10/11 machines, controlled 1080p/1440p/4K displays, the full resolution/DPI matrix, 1,000-building Babylon runtime, and long v0.1.2 stability runs were not available and are not claimed as passed. See `TEST_REPORT.md`.

## Privacy and license

AI City contains no cloud AI, external AI API, machine-learning model, login, telemetry, analytics, remote database, or runtime download. The repository remains private and has no selected project source license; third-party licenses continue to apply.
