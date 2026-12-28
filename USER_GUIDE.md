# Living City v0.5.0 user guide

Open **Live insights** in the top bar. Performance ranks processes and flags sustained growth. Network maps public TCP connections locally. Storage compares drive capacity and can watch one local folder at a time.

### Live insights

The panel always shows current measurements, including during history replay. Monitoring follows the existing sample interval. The city may skip trips when roads or vehicle pools are busy.

- **Performance** uses local rules. Select an app row to visit it. Red alerts include 25% CPU, 3 GiB of app memory, 64 MiB/s of app I/O or a process growing at least 128 MiB over 12 nondecreasing samples. These are review prompts. Caches can look like leaks. Low free space and busy I/O alone cannot establish disk latency. The GPU reading is the busiest measured engine.
- **Network** shows all-adapter deltas including LAN and possible VPN duplication. Today counts intervals observed while running, attributed to the date of the later sample. The current date and two totals are stored locally. Open the tab and wait one sample for TCP results. Choose a country or dot to filter. Flights connect the Windows region to approximate server countries, with no claim about transfer direction or physical routing. Endpoints may be proxies. Some islands only appear in filters. Per-app rates require two samples of the same IPv4 connection with Windows EStats already enabled. Only established public TCP connections are covered, up to 2,048. A spike means over 1 MiB/s and five times the previous average after at least eight intervals.
- **Storage** shows drives and application I/O. Choose a folder under the local Windows profile. A warehouse row represents a top-level subfolder or root files. Hover over the largest 32 packages per row for details. Only the ten largest rows are shown. Offline, hidden, system and linked entries are skipped. Local redirected folders may be unavailable. Monitoring continues after closing the panel until switched off or the app exits. Each scan covers up to 5,000 entries with a two-second soft limit. Short-lived changes can be missed. Matching unique timestamps and size suggest a move. A truck is symbolic and does not identify the source, destination or responsible app. Couriers use separate app I/O readings.
- **Compare duplicates** compares nonempty equal-size candidates byte by byte, with a 128 MiB read budget and up to 100 pairs. Results are a snapshot. Nothing is automatically deleted. Select Off to clear results. File paths are displayed only in full-name mode.


## CPU, RAM and history

The CPU and RAM buttons show whole-system percentages. Click either to color buildings by the use attributed to each installed app. The right panel ranks up to three matched apps. Unmatched processes still count toward the system total. Idle buildings are dark. Active colors move from blue through green, gold and orange to red. The four CPU thresholds are 0.5%, 2%, 5% and 15%. The RAM thresholds are 64, 256, 512 and 1024 MiB. Choose **City** to restore district colors.

Every building inspector has a chart of its last 60 available samples. Teal shows CPU and amber shows memory. Each series uses its own peak as its maximum. The History panel instead charts both system measurements on a shared percentage scale.

Press **History** and wait for two samples. Drag the slider to inspect an earlier sample or press **Play** to advance one stored sample per second. An amber Replay label identifies the selected time. **Go live** or closing History returns to the latest readings. Windows sampling continues in the background. The replay uses the current layout and simulates traffic from recorded activity. Exact character positions, vehicle routes, earlier app installations and weather are not recorded.

History is session-only. It includes local process names, IDs, resource readings and activity volumes. It omits Chrome history rows and file names. The latest 120 samples are retained at full frequency when space allows. Older data is thinned to roughly one sample per minute. A 24-hour age limit and a 120,000-row budget limit memory use. **Clear** erases the session history and monitoring resumes. This does not delete records from Chrome.

## Voice and typed commands

Select **City tools → Voice command** for one short listening session. The app uses a Windows list grammar, requires microphone access and compatible English speech support, and saves no audio. Type the same phrases and press Enter if speech is unavailable.

| Purpose | Phrases |
| --- | --- |
| Resources | show cpu, show memory, show background processes, show report |
| Navigation | take me to chrome, show biggest app, most active app, show hardware, start tour, go home |
| Views | cpu map, memory map, normal map |
| Changes | what changed today |

The **Park** shortcut visits a nearby landscaped plot if one exists. Flower beds, fountain spray and umbrellas use distance and quality limits. Live backdrop caps rendering at 30 FPS.

## Find a building or a person

After the first scan, choose **Apps** and type part of an app name. Press Enter to visit the first match. Click a building to inspect its publisher, version, running state and matched processes. **Enter office** opens a shared furnished interior. **Open application** works when Windows has one matching Start menu shortcut. Show names before launching an app.

Choose **Processes** to search by name or PID. Select a row to follow the person. The inspector lists CPU, memory and start time, with graphs covering up to 36 samples. A process can be visible even when its parent application cannot be identified. Occupations and appearances are fictional. Distant characters use simpler geometry to save rendering time.

## Inspect activity

Click a vehicle or select a trip in **City traffic** to see its endpoints and trigger. Use **Follow** while the trip is active. A sampled parent-child launch can create a route between applications. General CPU and I/O routes use the system core. Ordinary disk reads and writes can generate traffic.

Enable **Downloads + Chrome** before testing a download. The feed shows up to 12 recent records from the last 24 hours across standard local Chrome profiles. A completion can trigger a flight and a follow-up delivery truck. Select a completed record to replay a flight. Browser locks and private sessions can delay or prevent detection.

Folder monitoring checks up to 4,096 entries directly under `%USERPROFILE%\Downloads`. It keeps names in memory for comparison and reports up to 12 growing or new files per sample. Renaming a file or reserving disk space can trigger activity. If Chrome records are unavailable, incoming network activity plus file growth can suggest a download. Outbound bursts of 512 KiB or more can trigger estimated upload flights.

## Explore

- **Map**, **Walk**, **Tour**, **Air hub** and **Home** are on the camera bar. Drag to look and use WASD to move.
- **City tools → Drive** uses W/S for speed and A/D to steer. **Drone** adds E/Q for altitude.
- **GPS** shows an approximate route from a nearby building or system hub. Select a destination on the map to visit it.
- **Photo** hides the interface. **Live backdrop** uses a fullscreen window behind other windows while the app runs. It leaves Windows wallpaper settings unchanged. Press Esc to exit.
- **Hardware** shows the system district. Missing sensors display as unavailable. A removable drive can trigger a ship. Bluetooth indicates radio presence, not an active connection.

## Ask the local assistant

Try “Which process uses CPU?”, “Show me RAM”, “Take me to Chrome” or “What changed today?”. Answers use local rules. Today includes up to 120 observed changes from the current session. A high reading alone does not establish why a PC feels slow.

## Settings and troubleshooting

- Choose clear weather, clouds, fog, rain or storm. Storm includes flashes. Reduced motion disables rain and lightning and pauses traffic and walking.
- Local time defaults to 6 am and 6 pm transitions. Supply decimal latitude and longitude for approximate solar lighting. Coordinates stay in the session.
- If animation stutters, choose **Eco**, **Auto** resolution and a lower frame cap. Display refresh is a target, not a guaranteed frame rate.
- If a new app is missing, use **Refresh city**. Check filters and privacy labels. Allow a second sample for CPU readings.
- Use **Backup City** before switching versions. **Export Diagnostics** saves local performance and configuration information. Review exported files before sharing them.

[Back to README](README.md) · [Build instructions](BUILD.md)
