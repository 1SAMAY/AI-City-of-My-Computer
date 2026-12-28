# AI City of My Computer · Living City v0.3.2 preview

Open **City tools** for Drive (WASD), Drone (WASD + E/Q), Hardware, GPS, Photo or Live backdrop. Escape exits. Backdrop uses a fullscreen bottommost window while AI City runs. It does not replace the Windows wallpaper. Click the map to visit a location. The gold route approximates a path from the nearest building or system hub. Select an application and press Enter Office to visit a shared furnished room. Open Application asks Windows to open a unique same-name Start menu shortcut.

Choose weather in Settings. Local time uses 6 am / 6 pm unless you provide optional decimal latitude and longitude for approximate sunrise and sunset. These coordinates stay in memory. Storm adds occasional flashes. Reduced motion disables rain and lightning.

The assistant uses offline rules and current readings. Today covers observed changes in this session only, up to 120 events. Inventory is checked about every two minutes. Process graphs show up to 36 samples. The hardware district indicates CPU, RAM, highest individual GPU engine counter, fullest fixed volume, Bluetooth radio presence and Recycle Bin count. A ship represents removable storage. Hardware sensor availability varies.

Incoming flights dispatch trucks. Outbound network bursts of at least 512 KiB are possible uploads. Defender and Windows servicing process activity can prompt a service vehicle. These and the occupations, employee movements and couriers are symbolic. Detection does not prove a specific file transfer, antivirus scan or update.

Each sampled process is assigned a sidewalk walker by PID and process start time. Clothing, age group and appearance are decorative. They do not reflect information about people using the PC. Click a pedestrian to inspect the process, or choose a Processes row to find and follow its walker. Show building appears for a matched application. Pedestrians outside the camera range keep their simulation state without a rendered mesh. Reduced motion keeps them stationary.

Click a car, bike, truck or plane for the route and activity behind the trip. Use Follow to ride along. CPU and memory correspond to the matched application at the latest sample, while I/O at dispatch is the sampled volume that triggered the trip. Multiple vehicles can share intersections. The city simulates separate walking strips and road following distances, without a full traffic physics engine.

Towers now share a polygon outline between their facades, roof caps, floor bands and entrance details. A stable seed varies the architectural details. Distant trim is hidden according to the quality setting.

Use Apps → Show full names to display app names on nearby rooftops, in the app list and on routes. Processes lists running executables, including background services without an app match. Search by PID or name. Only confidently matched processes link to buildings. Process readings are sampled locally and are not saved to the database or included in diagnostic exports.

Walk accepts WASD and arrow keys. Drag to look around, use Esc to leave, or switch directly to Tour. This build includes the Babylon collision coordinator required by Walk.

Every application has a separate road-bounded block. The first refresh migrates older grouped plots, so some addresses change. Large inventories increase the grid density and can place apps outside their category's original district.

The City traffic panel shows recent local activity. Click a trip to follow it. WASD or a canvas click releases the camera. Home returns to the neighbourhood. A process launched by a different identified application creates an app-to-app car trip when the launch is observed. Other CPU and I/O activity sends vehicles to the System core. Roads represent work symbolically and do not identify the destination of arbitrary Windows data. Short-lived processes between samples may be missed.

Choose Enable Downloads + Chrome to monitor the Downloads folder and recent Chrome downloads locally. This choice persists on this PC. AI City queries up to 12 recent download statuses from standard Chrome profiles in the last 24 hours. Only times, byte counts and states are requested, with no filenames, URLs or page visits. Recent completions can be replayed. New completions trigger a flight regardless of size. A busy database can delay detection. Private sessions and other browsers may not leave Chrome records. If Chrome is unavailable, folder changes with incoming network activity can trigger estimated flights. Other file growth travels by road. No network payloads are inspected. One trip per origin and destination is shown at a time. Repeated activity is combined until that trip finishes.

This Windows preview presents one city. Choose City Map, free flight, Walk City or the cinematic tour. WASD moves and dragging rotates the view. Sky lighting cycles over six minutes or stays at day or night. Reduced motion stops traffic and the automatic sky cycle.

Installed size shapes each building where available. Running apps light up. Above 5% CPU the windows brighten further. Select an app for estimated CPU and summed process memory. The first CPU sample needs a baseline. Unmatched processes contribute only to aggregate activity.

Every three seconds the app samples process I/O. Traffic represents activity, including ordinary program reads and writes. It cannot prove an upload, download or route between apps. Optional Downloads monitoring compares file sizes directly inside %USERPROFILE%\Downloads (up to 4096 entries, no subfolders). Names are held in memory for comparison only. New or growing files generate up to 12 signals per sample, largest first. Renames or preallocation can also trigger signals. Bikes represent I/O or file sizes below 1 MiB, trucks from 64 MiB, and cars in between. CPU work uses cars. Traffic is capped at 5, 12 or 22 vehicles according to quality. No file contents are read.

Use npm ci, npm run tauri dev for development. Verify with npm run test:frontend, node scripts/test-traffic.cjs, npm run build and cargo test --manifest-path src-tauri/Cargo.toml. The preview uses the existing app data directory. Back up saved layouts before switching versions.

## Historical v0.1.2 documentation

AI City turns installed Windows applications into a private, interactive cyberpunk city. Version 0.1.2 adds a separate square plot for every normal application while preserving the v0.1.1 organized grid, v0.1.0 legacy renderer, stable identities, discovery, monitoring, and release history.

Publisher: **Samay**

Platform: **Windows 10/11 x64**

Current version: **0.1.2 (unsigned)**

AI City is fully offline. It has no cloud AI, machine-learning model, external AI API, login, telemetry, analytics, remote database, or runtime dependency download. Classification, visualization, and performance adaptation use transparent local rules.

## Version 0.1.2 highlights

- Keeps each road-bounded city block compact, with multiple clearly separated square plots inside it.
- Assigns exactly one normal application building to each unique plot; every building remains independently selectable and retains its stable identity, activity, label, details, design seed, and saved logical plot.
- Stores `gridX`, `gridZ`, center, road-facing side, entrance, occupancy, and application identity for v0.1.2 plots.
- Adds thin-instanced plot surfaces, borders, and road-access paths without creating one mesh per plot.
- Retains deterministic straight roads, intersections, sidewalks, curbs, markings, crosswalks, traffic props, district signs, and pooled streetlights from v0.1.1.
- Keeps the v0.1.1 `organized-grid-v1` plan after migration and falls back to it if `separated-square-plots-v1` is invalid. The v0.1.0 layout remains another selectable fallback.
- Adds live render-resolution modes: Auto, 50%, 67%, 75%, 85%, 100%, and Native.
- Adds live frame-rate modes: 30, 60, 90, 120, 144, 165, 240, Display Refresh, and Unlimited.
- Auto resolution uses quality, physical pixel count, moving-average FPS, sustained thresholds, and cooldowns. It never reacts to one slow frame or fights an intentional 30 FPS cap.
- Expands privacy-bounded diagnostics with 1% low FPS, visible meshes, shadow casters, render scale, quality, FPS mode, and measured display refresh rate.
- Improves high-DPI/large-display UI sizing with capped responsive rails and control sizes.

## City hierarchy

```text
World
└── District
    └── Road-bounded city block
        ├── Square plot → one application building
        ├── Square plot → one application building
        ├── Square plot → one application building
        └── Square plot → one application building
```

A normal plot is 9.5 × 9.5 world units. A normal block can contain a 4 × 2 plot grid. Landmark blocks remain reserved and never share a normal application plot. Roads are generated first; buildings then snap to free plots and face the connected road.

## Migration and fallback

Fresh v0.1.2 profiles start with **Separated square plots v0.1.2**. Existing v0.1.1 profiles stay on **Organized grid v0.1.1** until the user chooses the new mode and confirms regeneration. AI City exports a local backup, generates and validates in memory, saves only after success, and retains both prior layout systems.

If the separated plan is missing or invalid, AI City uses the retained v0.1.1 organized plan when valid, otherwise the v0.1.0 legacy layout. Opening v0.1.2 never silently repositions an existing city.

## System requirements

- Windows 10 or Windows 11, 64-bit only
- Microsoft Edge WebView2 Runtime
- WebGL 2-capable GPU recommended

The release is unsigned because no code-signing certificate was supplied. Windows SmartScreen may warn. Verify the checksums before running a downloaded executable.

## Release files

v0.1.2 files are isolated in `releases/v0.1.2` so the existing v0.1.1 artifacts and root checksum file remain unchanged:

- `AI-City-of-My-Computer-Setup-v0.1.2.exe`
- `AI-City-of-My-Computer-Portable-v0.1.2.zip`
- `AI-City-of-My-Computer-Source-v0.1.2.zip`
- `SHA256SUMS.txt`

See [release notes](RELEASE_NOTES.md), [test report](TEST_REPORT.md), and [build instructions](BUILD.md).

## Run from source

```powershell
git clone https://github.com/1SAMAY/AI-City-of-My-Computer.git
cd AI-City-of-My-Computer
npm.cmd ci
npm.cmd run check
npm.cmd run tauri dev
```

Build-time internet access may be needed only for approved Node, Rust, Tauri, Babylon.js, or Windows toolchain dependencies. The built application works offline.

## Local data and privacy

Settings and layouts are stored in `%APPDATA%\com.samay.aicity\ai-city.db`. SQLite is bundled; no database service is needed. Corrupt databases are quarantined locally before clean recovery.

**Backup City** and **Export Diagnostics** write user-requested files below the application data directory. Diagnostics exclude application names, publishers, versions, process names, and paths. Discovery is read-only; AI City opens a matching Start menu shortcut only on explicit request.

## Architecture documents

- [v0.1.2 code audit](docs/V0.1.2_CODE_AUDIT.md)
- [v0.1.2 change plan](docs/V0.1.2_CHANGE_PLAN.md)
- [separated plot architecture](docs/SEPARATED_BLOCK_ARCHITECTURE.md)
- [city measurements](docs/CITY_MEASUREMENTS.md)
- [roads and streetlights](docs/ROAD_AND_STREETLIGHT_SYSTEM.md)
- [building size mapping](docs/BUILDING_SIZE_MAPPING.md)
- [4K rendering](docs/4K_RENDERING.md)
- [performance optimization](docs/PERFORMANCE_OPTIMIZATION.md)
- [layout migration](docs/LAYOUT_MIGRATION.md)
- [regression tests](docs/REGRESSION_TESTS.md)
- [manual test checklist](docs/MANUAL_TEST_CHECKLIST.md)

## Source license status

This repository remains private during initial development. No project source license has been selected, so the source is not licensed for redistribution. Select an appropriate open-source or source-available license before making the repository public. Third-party terms are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
