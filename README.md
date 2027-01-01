<p align="center">
  <img src="docs/city.svg" width="960" alt="AI City of My Computer — Your PC has a skyline.">
</p>

<h1 align="center">AI City of My Computer</h1>

<p align="center">
  <strong>Every app gets an address. Every process gets a face.</strong><br>
  Explore your Windows PC as a living 3D city built by Samay.
</p>

<p align="center">
  <a href="https://github.com/1SAMAY/AI-City-of-My-Computer/releases/download/v0.5.0/AI-City-of-My-Computer-Setup-v0.5.0.exe"><img src="docs/download.svg" width="360" alt="Download AI City for Windows x64"></a>
</p>

<p align="center">
  <strong>v0.5.0 · Windows 10 &amp; 11 · x64 · WebView2 required</strong><br>
  <a href="https://github.com/1SAMAY/AI-City-of-My-Computer/releases/download/v0.5.0/AI-City-of-My-Computer-Setup-v0.5.0.exe">Windows installer</a> &nbsp;·&nbsp;
  <a href="https://github.com/1SAMAY/AI-City-of-My-Computer/releases/download/v0.5.0/AI-City-of-My-Computer-Portable-v0.5.0.zip">Portable ZIP</a> &nbsp;·&nbsp;
  <a href="https://github.com/1SAMAY/AI-City-of-My-Computer/releases/download/v0.5.0/SHA256SUMS.txt">SHA-256 checksums</a> &nbsp;·&nbsp;
  <a href="https://github.com/1SAMAY/AI-City-of-My-Computer/releases/tag/v0.5.0">Release notes &amp; source</a>
</p>

> Both Windows builds are unsigned. Windows may show a publisher warning. You can check the file against the published SHA-256 checksums before opening it. For the portable version, extract the ZIP first.

## Take a walk through Task Manager

Open an app and watch its tower light up. Click a pedestrian to see the process behind it, then follow them down the street as their CPU and memory graphs update. Spot a truck on the road? Select it to see what triggered the trip.

**Try this first** — Search for your browser in **Apps** and press **Enter** to fly to its building. Switch to **RAM**, open a few tabs and watch the city change. After two samples, open **History** to replay the moment.

## Live Insights

Open **Live insights** in the top bar to investigate what’s happening on your PC.

| View | What you can discover |
| --- | --- |
| **Performance** | Find the busiest processes, visit a red building and check for sustained memory growth. A warning is a clue, not proof of a leak. |
| **Network** | Follow flights to approximate server countries on an offline map. Filter by country to see public TCP connections. Per-app speeds depend on Windows counters. Daily totals cover all adapters while AI City runs. |
| **Storage** | Check free space, rank apps by I/O and choose a local folder to watch. Compare possible duplicates on demand without deleting files. |

## Read the city

| In the city | On your computer |
| --- | --- |
| Tower size and lights | Reported installation size shapes the building. Running state and CPU use change the lighting. |
| Pedestrian | One sampled process, identified by PID and start time. Select it for its name, resource graphs and matched app. |
| Bike, car, bus or truck | Process activity, app launches or file growth. Click a trip to inspect the trigger. |
| Cargo flight and delivery truck | A Chrome completion or an estimated download when folder monitoring is enabled. Outbound flights indicate possible uploads. |
| Power plant, apartments and GPU lab | CPU load, memory usage and the highest reported GPU engine counter. |
| Warehouse, harbour, tower and recycling center | Fullest fixed volume, removable storage, Bluetooth radio presence and Recycle Bin count. |

The city samples Windows activity roughly every three seconds and checks for installed app changes about every two minutes while active. Short-lived processes can be missed. Routes, jobs and service vehicles illustrate activity. They cannot establish the destination of a specific file or confirm an antivirus scan.

## Explore the streets

1. Open **Apps**, search for an application and press Enter to fly to it. Select **Enter office** to look inside.
2. Choose **Processes** and click a row to follow its pedestrian. Nearby characters have detailed outfits, accessories and moving joints.
3. Open **City tools** to drive, use the drone, visit Hardware or open GPS. Try asking “Show me RAM” in the local assistant.
4. Change the weather and sky in **Settings**. For slower hardware, start with Eco quality and Auto render resolution.

| Mode | Controls |
| --- | --- |
| Walk or fly | WASD to move, drag to look |
| Drive | W/S for speed, A/D to steer |
| Drone | WASD and E/Q for altitude |
| Photo or live backdrop | Esc to return to the interface |

Try **City tools → Voice command** and say “CPU map”, or type the command instead. Replay history stays in memory until you close the app.

## Data and privacy

AI City runs locally. The assistant uses built-in rules and the current session. No account, remote AI service or model download is required. Settings and layouts are stored in `%APPDATA%\com.samay.aicity\ai-city.db`.

**Downloads + Chrome** is optional. It compares file sizes in the Downloads folder and reads recent Chrome download times, sizes and states. The Downloads monitor does not read file contents. In Storage, an explicit duplicate comparison reads candidate files locally. Only daily adapter totals and their date persist in WebView storage. Network uses bundled DB-IP data without sending addresses to a service. **Open application** asks Windows to launch a unique matching Start menu shortcut only when you click it.

## Run from source

Use 64-bit Windows with WebView2, Node.js 20+, stable Rust for MSVC, Microsoft C++ Build Tools and the Windows SDK. A WebGL 2 capable GPU is recommended.

```powershell
git clone https://github.com/1SAMAY/AI-City-of-My-Computer.git
cd AI-City-of-My-Computer
npm.cmd ci
npm.cmd run tauri dev
```

Use the Tauri window for live Windows data. To build a standalone executable, run `npm.cmd run tauri -- build --no-bundle`. See [BUILD.md](BUILD.md) for installer packaging and verification.

## Development

```powershell
npm.cmd run check
```

- [Windows backend](src-tauri/src/) handles inventory, process sampling, hardware readings and storage.
- [3D city](src/city/) contains the Babylon.js geometry, roads, pedestrians and traffic simulation.
- [Application UI](src/main.ts) connects the live samples to the inspector, controls and assistant.

See [third-party notices](THIRD_PARTY_NOTICES.md) for dependency licenses.

---

[User guide](USER_GUIDE.md) · [Build and test](BUILD.md) · [Changelog](CHANGELOG.md) · [Report a bug](https://github.com/1SAMAY/AI-City-of-My-Computer/issues)
