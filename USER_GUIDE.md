# AI City of My Computer — User Guide

## Start

Install with the unsigned NSIS installer, or extract the portable ZIP and run `AI City of My Computer.exe`. The first launch scans installed applications and creates the city locally. No login or internet connection is required.

The first launch also opens a short privacy and controls guide. Choose **Help & Privacy** or press `?` to reopen it later. All controls and application rows are reachable with `Tab`; the cyan outline shows keyboard focus. Press `/` to focus application search and `R` to refresh the city when focus is not inside a text or selection control.

## Move through the city

- `W`, `A`, `S`, `D`: fly forward, left, backward, and right
- Drag with the pointer: look around
- Click a building: select it and open its application details
- Click an application in the left list: select and fly to its building
- `Esc`: close the current selection

Select **Walk City** to enter first-person mode. Use `W`, `A`, `S`, and `D` to walk and drag to look. The ground, application buildings, and city edges are collision boundaries. Select **Exit Walk Mode** or press `Esc` to return immediately to the free-fly camera.

Walk mode does not add camera bobbing or transition animation. It therefore remains available when Reduced motion is enabled.

Select **Start City Tour** for a local cinematic orbit around the city. Select **Stop City Tour**, press any key, click or drag in the city, use the pointer wheel, select a building, or enter another camera mode to take control immediately. The tour button is disabled when Reduced motion is enabled, and enabling Reduced motion stops an active tour.

## Premium landmarks

- **Neon Arena / Gaming:** a magenta twelve-sided platform, four tapered pylons, and an elevated halo.
- **Code Spire / Development:** a cyan foundation, five alternating stacked blocks, and a tapered antenna.

Both landmarks are generated locally from basic 3D shapes. They do not contain downloaded or copied game artwork.

## Find applications

- **Search applications** filters the left list by its visible label.
- **District** filters applications by rule-based category.
- **Active now** shows only reliably matched running applications.
- **Refresh City** performs a new installed-application scan.

Processes without reliable identity evidence stay in the `Unknown` count. AI City never guesses which application they belong to.

If activity monitoring fails, AI City removes stale active highlights and process counts, displays `N/A` for the Unknown count, and keeps the static city available. It retries at the normal monitoring interval and displays a recovery message after a successful sample.

## Graphics quality

- **Eco** reduces resolution and disables glow for the best chance of usable performance on lower-end hardware.
- **Balanced** is the default and targets a good quality/performance tradeoff.
- **High** uses native resolution and stronger visual effects.

On a new profile, AI City reads total RAM and processor counts locally and selects a conservative initial mode: Eco below 8 GB RAM or 4 logical processors, otherwise Balanced. It does not automatically select High because the current probe does not claim to know GPU memory or performance.

While the initial quality remains automatic, AI City lowers quality by one step after eight consecutive samples below 45 FPS. It restores one step only after 30 consecutive samples at 55 FPS or higher and never rises above the hardware recommendation. A 15-sample cooldown after each change prevents rapid oscillation.

Selecting Eco, Balanced, or High creates a manual override that is saved and disables automatic adaptation. Existing saved quality choices are treated as manual.

## Privacy modes

- **Show app names** displays full names.
- **Names on selection** uses generic labels until a building is selected.
- **Generic labels** hides names and publisher/version details.

Privacy and quality choices are saved in a local SQLite database. The application has no telemetry, analytics, cloud APIs, or remote database.

## Building identity

The building ID is based on stable evidence rather than the installed version. Updating an application should keep its existing design and position. If an application is uninstalled, its building leaves the active city while its former location remains archived locally. A reinstall can reclaim that location when the same stable identity is detected.

Each new stable identity deterministically selects its tower height, footprint, orientation, and procedural form. The four form families include rectangular, narrow slab, hexagonal, and tapered octagonal towers. Older saved cities receive deterministic footprint values without moving buildings or changing their saved height, orientation, or form.

New buildings are placed within the district selected by the local category rules. Neon road routes connect each district to the system core. Once a building has a saved district and location, a refresh or later rule change does not silently move it.

Some packaged applications also register a Win32 uninstall entry. AI City combines those records only when Windows provides the same exact package-family identity on both records. Matching names or publishers are not enough. When a reliable package identity replaces an older internal Win32 identity, the older identity remains an alias so its archived building design and location can be restored.

## Minimized behavior

When minimized, AI City stops 3D rendering and changes activity monitoring from every 5 seconds to every 30 seconds. Rendering and normal monitoring resume when the window is restored.

## Troubleshooting

- **The app is absent:** it may be a hidden system/helper component, lack a normal uninstall registration, or be a packaged component without a launch entry.
- **An active app is not glowing:** the process did not provide an unambiguous executable or install-path match. This conservative behavior prevents false identity claims.
- **Monitoring unavailable warning:** the last active states were cleared because they are no longer trustworthy. Keep the app open; monitoring retries automatically while the static city remains usable.
- **Low frame rate:** choose Eco mode and close other GPU-heavy applications.
- **SmartScreen warning:** version 0.1 is unsigned. Verify the SHA-256 checksum before running it.
- **Blank window:** repair or install the Microsoft Edge WebView2 Runtime, then restart AI City.
- **Persistence recovery warning:** AI City found invalid local data and restored a safe state. Invalid JSON remains in the database's recovery table. A physically corrupt database is preserved beside the replacement as `ai-city.corrupt-<timestamp>.db`.

## Local data

AI City stores settings and archived building positions in `%APPDATA%\com.samay.aicity\ai-city.db`. The first launch after upgrading from the initial checkpoint migrates existing browser-local data once. No database service, account, or internet connection is required.

Choose **Backup City** to save a JSON copy of settings and the complete active/archived building layout. Choose **Export Diagnostics** to save a bounded report containing counts, hardware summary, graphics state, and warnings—but no application names, publishers, versions, process names, or paths. Both files are written only after you request them, under `%APPDATA%\com.samay.aicity\exports`, and the saved path is shown in the city notice.

Version 0.1 does not include an in-app restore/import control. Keep backup JSON files as a separate safety copy for inspection or a future compatible restore tool; do not replace or edit `ai-city.db` while AI City is running.
