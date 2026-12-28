# AI City of My Computer

**Living City v0.5.0 preview** · Windows 10/11 x64 · Built by Samay

Explore your Windows PC as a 3D city. Installed apps become buildings, running processes walk the streets, and traffic shows what your computer is doing. Select a pedestrian to see the process behind it, then follow it through the city while CPU and memory readings update.

[User guide](USER_GUIDE.md) · [Build and test](BUILD.md) · [Release notes](RELEASE_NOTES.md) · [Changelog](CHANGELOG.md)

## Try v0.5.0

Open **Live insights** in the top bar. Performance ranks processes and flags sustained growth. Network maps public TCP connections locally. Storage compares drive capacity and can watch one local folder at a time.

- Choose **CPU** or **RAM** above the city to color buildings by usage. Pick a top app on the right to see its recent peaks.
- Open **History** after two samples. Drag the slider, press **Play**, then **Go live**. History stays in memory and clears when the app closes.
- Try **City tools → Park**, watch traffic slow for signals or follow a pedestrian during rain.
- Use **City tools → Voice command** for one Windows speech command such as “CPU map”. The same commands work in the text field.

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

## Run from source

Use 64-bit Windows with WebView2, Node.js 20+, stable Rust for MSVC, Microsoft C++ Build Tools and the Windows SDK. A WebGL 2 capable GPU is recommended.

```powershell
git clone https://github.com/1SAMAY/AI-City-of-My-Computer.git
cd AI-City-of-My-Computer
npm.cmd ci
npm.cmd run tauri dev
```

Use the Tauri window for live Windows data. To build a standalone executable, run `npm.cmd run tauri -- build --no-bundle`. See [BUILD.md](BUILD.md) for installer packaging and verification.

## Take a first tour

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

## Data and privacy

AI City runs locally. The assistant uses built-in rules and the current session. No account, remote AI service or model download is required. Settings and layouts are stored in `%APPDATA%\com.samay.aicity\ai-city.db`.

**Downloads + Chrome** is optional. It compares file sizes in the Downloads folder and reads recent Chrome download times, sizes and states. The Downloads monitor does not read file contents. In Storage, an explicit duplicate comparison reads candidate files locally. Only daily adapter totals and their date persist in WebView storage. Network uses bundled DB-IP data without sending addresses to a service. **Open application** asks Windows to launch a unique matching Start menu shortcut only when you click it.

## Development

```powershell
npm.cmd run check
```

- [Windows backend](src-tauri/src/) handles inventory, process sampling, hardware readings and storage.
- [3D city](src/city/) contains the Babylon.js geometry, roads, pedestrians and traffic simulation.
- [Application UI](src/main.ts) connects the live samples to the inspector, controls and assistant.

See [third-party notices](THIRD_PARTY_NOTICES.md) for dependency licenses.
