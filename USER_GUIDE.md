# AI City of My Computer — User Guide

## Start

Install the unsigned NSIS package or extract the portable ZIP and run `AI City of My Computer.exe`. No login or internet connection is required. The first launch explains privacy and controls; choose **Help & Privacy** or press `?` to reopen it.

Fresh v0.1.2 profiles use separated square plots. Existing v0.1.1 profiles keep their organized city until you explicitly choose the new layout and confirm.

## Move and select

- `W`, `A`, `S`, `D`: move.
- Drag in the city: look around.
- Click a building or application row: select it and open details.
- `Esc`: close the selection or leave Walk mode.
- `/`: focus search.
- `R`: refresh inventory when focus is outside an input/select.

**Walk City** enables first-person gravity and collisions. **Start City Tour** runs a deterministic local orbit. Any navigation input stops the tour; Reduced motion disables it.

Every application building stays individually selectable. Square plot surfaces are decorative and not selectable, so they cannot hide a building pick.

## Find applications

- **Search applications** filters the visible list.
- **District** filters the existing rule-based application category.
- **Active buildings only** shows reliable process matches.
- **Refresh City** reads current installed-application metadata.

AI City marks activity only with reliable executable or unambiguous install-path evidence. Unmatched and ambiguous processes remain **Unknown**. It never guesses an identity.

## City layout modes

- **Separated square plots v0.1.2:** multiple square plots inside each road-bounded block, exactly one normal app building per plot, visible spacing, road access, and deterministic grid coordinates.
- **Organized grid v0.1.1:** the retained v0.1.1 rectangular plot plan and renderer behavior.
- **Legacy v0.1.0:** the complete original renderer and saved placement.

Selecting a layout that is already saved simply reloads it. Generating **Separated square plots v0.1.2** displays a confirmation because buildings may be repositioned. AI City then:

1. exports a local backup;
2. generates the new plan in memory;
3. validates roads, blocks, plots, buildings, identities, entrances, and streetlights;
4. saves only after successful validation; and
5. retains the v0.1.1 and v0.1.0 layouts.

If generation or saving fails, the current city stays active. If saved separated data is invalid at startup, AI City uses the v0.1.1 organized plan when available, otherwise legacy.

Application updates preserve the plot and procedural design. Uninstall archives the building identity and former plot locally. A reliable reinstall restores that plot when possible. Refreshing inventory never rebuilds road meshes; activity sampling only changes existing building materials.

## Building size and activity

Reliable installed size is normalized logarithmically from 1 MB to 100 GB. It controls permanent height and footprint within central minimums, maximums, district limits, plot boundaries, and setbacks. Missing or invalid size uses a neutral 256 MB input. AI City never scans installation directories to invent a size.

Running state changes temporary light/material activity. CPU and memory are not used as permanent size inputs in v0.1.2.

## Graphics quality

- **Eco:** reduced Auto scale, low detail, glow off, no shadows, emissive-only streetlights.
- **Balanced:** moderate Auto scale/detail and up to four nearby real streetlights.
- **High:** higher Auto scale/detail, 1024 shadow map, and up to eight nearby real streetlights.

There is no Ultra mode. High is not chosen automatically without reliable GPU evidence.

## Render resolution

- **Auto (recommended):** selects a safe internal resolution using quality, physical pixel count, and sustained moving-average FPS.
- **50%, 67%, 75%, 85%, 100%:** fixed fractions of the capped physical display resolution.
- **Native display:** full reported device-pixel ratio, including values above the normal cap.

Changes apply immediately. Auto lowers one step only after eight sustained samples below 87% of its target, restores one step after 30 samples at or above 97%, and waits 15 samples after changing. A 30 FPS cap uses 30—not 60—as its target.

## Frame rate

- Fixed: 30, 60, 90, 120, 144, 165, or 240 FPS.
- **Display refresh (recommended):** follows browser animation frames and records an estimated display rate when frames are available.
- **Unlimited:** adds no software cap. WebView2, the compositor, or display may still synchronize it. This mode can increase heat and power use.

The setting applies live and animations remain time-based. Rendering stops completely while minimized or document-hidden.

## Privacy labels

- **Full names:** application names and available metadata.
- **Names on selection:** generic until selected.
- **Generic labels:** hides names and publisher/version details.

Settings are stored only on this PC. There is no telemetry, analytics, cloud API, login, or remote database.

## Backups and diagnostics

**Backup City** exports settings plus all active/archived layout engines as local JSON. **Export Diagnostics** writes counts, hardware summary, quality, FPS/average/1% low, frame time, draw calls, active/visible meshes, active lights, shadow casters, triangles, optional JS heap, city-object count, render scale, FPS mode, and warnings.

Diagnostics exclude application names, publishers, versions, process names, and paths. v0.1.2 does not include an in-app restore/import control.

## Troubleshooting

- **Application absent:** it may be an intentionally hidden system/helper component or lack a normal app registration.
- **Application not active:** no reliable identity evidence matched its current process.
- **Separated layout rejected:** the retained v0.1.1 or legacy renderer is active; review the notice/diagnostics before trying regeneration again.
- **No free plot:** retain the saved city or use a fallback. The generator fails safely rather than sharing or overlapping a plot.
- **Low frame rate:** use Auto resolution, Eco quality, or a lower fixed FPS cap.
- **Text too small at 4K:** confirm Windows display scaling is configured; the UI also uses bounded large-display sizing.
- **Blank window:** repair Microsoft Edge WebView2 Runtime.
- **SmartScreen warning:** v0.1.2 is unsigned; verify `SHA256SUMS.txt`.

## Local data

Production data is stored in `%APPDATA%\com.samay.aicity\ai-city.db`. SQLite is bundled. AI City reads Windows inventory and active-process metadata and can launch matching Start menu shortcuts from the building inspector.
