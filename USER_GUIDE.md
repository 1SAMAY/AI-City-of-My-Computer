# AI City of My Computer - User Guide

## Start

Install the unsigned NSIS package or extract the portable ZIP and run `AI City of My Computer.exe`. The app scans installed applications and creates the city locally. No login or internet connection is required.

The first launch opens a privacy and controls guide. Choose **Help & Privacy** or press `?` to reopen it. All controls and application rows are reachable with `Tab`; the cyan outline shows keyboard focus. Press `/` to focus search and `R` to refresh when focus is not inside an input/select control.

Fresh profiles use the organized grid. Existing v0.1.0 profiles stay on their original layout until an organized regeneration is explicitly confirmed.

## Move through the city

- `W`, `A`, `S`, `D`: fly forward, left, backward, and right.
- Drag in the city: look around.
- Click a building or application row: select it and open details.
- `Esc`: close selection or leave Walk mode.

Choose **Walk City** for first-person movement with gravity and collisions against the ground, application buildings, and city edges. Choose **Exit Walk Mode** or press `Esc` to return to free-fly.

Choose **Start City Tour** for a deterministic local cinematic orbit. Any keyboard, pointer, wheel, selection, or camera-mode input stops the tour. Reduced motion disables the tour.

## Find and inspect applications

- **Search applications** filters the left list by the currently permitted label.
- **District** filters by the existing local rule-based category.
- **Active buildings only** shows applications with reliable process matches.
- **Refresh City** performs a new installed-application scan.

AI City marks a building active only after reliable exact executable or unambiguous install-path evidence. Unmatched or ambiguous processes remain **Unknown**. The app never guesses identity.

If process monitoring fails, stale active highlights/counts are cleared, the static city remains usable, and monitoring retries automatically.

## Organized city

The **City layout** selector provides:

- **Organized grid:** planned districts, connected roads, blocks, plot-aligned application buildings, sidewalks, crossings, traffic signals, and streetlights.
- **Legacy v0.1.0:** the complete previous renderer and saved placement behavior.

Switching an existing legacy city to **Organized grid**, or pressing **Regenerate Organized City**, displays a confirmation because buildings will be repositioned. On confirmation, AI City:

1. exports a local backup;
2. generates the plan in memory;
3. validates roads, plots, buildings, bounds, entrances, and streetlights;
4. saves only after validation succeeds; and
5. retains the legacy layout for rollback.

If backup, generation, validation, or saving fails, the current city remains active. Selecting **Legacy v0.1.0** later changes only the active renderer; it does not erase the organized plan.

Every organized building is assigned to a road-side plot. Its entrance faces that road, and its permanent dimensions stay within the plot and district limits. Application updates preserve the saved structure and location. Uninstall archives the identity/plot locally; a reliable reinstall restores it when possible.

## Building size and activity

When Windows reports reliable installed size for a Win32 application, AI City uses a bounded logarithmic scale to control footprint and height. Missing/packaged sizes use a neutral 256 MB design input; installation directories are not scanned.

Installed size affects only a new permanent structure. Running state changes temporary lighting. AI City does not collect or invent CPU/memory values for permanent size, and a process update never moves a building or rebuilds the road network.

The Gaming district contains the original procedural Neon Arena and Development contains the procedural Code Spire. All city geometry and materials are created locally from Babylon primitives; no copied game artwork or remote asset is used.

## Graphics quality

- **Eco:** 1.65 hardware scale, glow off, low building detail, emissive streetlights only, no shadows, 90-unit lamp range.
- **Balanced:** 1.2 hardware scale, moderate glow/detail, at most four nearby real streetlights, no building shadows, 150-unit lamp range.
- **High:** native scale, richer glow/detail, at most eight nearby real streetlights, 1024-pixel bounded shadows, 240-unit lamp range.

There is no Ultra mode in v0.1.1.

On a new profile, local RAM/processor counts select Eco below 8 GB RAM or four logical processors and Balanced otherwise. High is never selected automatically without reliable GPU evidence. A saved or manually chosen mode wins.

While quality remains automatic, the rule-based governor uses moving-average FPS. It lowers one level after eight sustained samples below 45 FPS, restores one level after 30 samples at 55 FPS or higher, waits 15 samples after a change, and never exceeds the local hardware recommendation. Every automatic transition is logged. Selecting a quality mode makes it manual and disables adaptation.

## Privacy labels

- **Full names:** shows application names and available metadata.
- **Names on selection:** generic labels until selected.
- **Generic labels:** hides names and publisher/version details.

Privacy and quality settings are stored only on this PC. AI City has no telemetry, analytics, cloud API, login, or remote database.

## Backups and diagnostics

**Backup City** writes settings plus complete active/archived layout data as local JSON. **Export Diagnostics** writes a bounded JSON report with counts, hardware summary, quality, FPS/frame metrics, draw calls, active mesh/light and triangle counts, memory when WebView2 exposes it, city-object count, and warnings.

Exports are written only after you request them below `%APPDATA%\com.samay.aicity\exports`. Diagnostics exclude application names, publishers, versions, process names, and paths.

Version 0.1.1 does not include an in-app restore/import control. Keep backup JSON separately and do not edit `ai-city.db` while AI City is running.

## Minimized behavior

When minimized or document-hidden, the Babylon render loop stops and process monitoring changes from every 5 seconds to every 30 seconds. Rendering and normal monitoring resume after restore.

## Troubleshooting

- **Application absent:** it may be a hidden system/helper component, lack a normal uninstall registration, or be a packaged component without a launch entry.
- **Application not glowing:** the current process did not provide a reliable unambiguous match.
- **Organized layout rejected:** AI City found invalid plan data and used the retained legacy renderer. Review the local notice/diagnostics and regenerate only after making a backup.
- **No free plot:** switch to legacy and retain the saved data; the organized generator reports the capacity problem rather than overwriting a plot.
- **Low frame rate:** select Eco and close other GPU-heavy applications.
- **SmartScreen warning:** v0.1.1 is unsigned. Verify `SHA256SUMS.txt` before running it.
- **Blank window:** repair or install Microsoft Edge WebView2 Runtime, then restart.
- **Persistence recovery warning:** invalid JSON is archived locally; a physically corrupt database is preserved as `ai-city.corrupt-<timestamp>.db` before replacement.

## Local data

AI City stores settings and archived layouts in `%APPDATA%\com.samay.aicity\ai-city.db`. SQLite is bundled, so no database service or runtime download is required. The application reads Windows inventory/active-process metadata but cannot launch, modify, uninstall, or update applications.
