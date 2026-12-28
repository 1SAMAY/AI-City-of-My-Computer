# Living City v0.3.2 user guide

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
