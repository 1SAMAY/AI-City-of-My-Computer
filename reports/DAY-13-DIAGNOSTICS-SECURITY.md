# Day 13 — Diagnostics, Backup, and Offline Security

Status: **Complete — 2026-07-20**

## Acceptance evidence

- Backup exports settings plus the stable active/archived layout as valid JSON.
- Diagnostics export only aggregate application/process counts, bounded warnings, hardware summary, and runtime graphics state.
- Diagnostic exports exclude application names, publishers, versions, process names, and paths.
- The native command accepts only `backup` or `diagnostics`, writes only below the local `exports` folder, rejects non-object/invalid JSON, and enforces a 2 MB limit.
- Native tests cover a valid export, path traversal rejection, invalid JSON, and oversize rejection.
- `npm.cmd run check` passed after the change.

## Offline and write-boundary audit

- Runtime source scan found no `fetch`, `XMLHttpRequest`, WebSocket, beacon, telemetry, or analytics implementation.
- The production CSP allows only bundled self-resources plus Tauri IPC/asset protocols; it declares no internet origin.
- Windows bundling explicitly sets WebView2 installation mode to `skip`; the installer cannot download the runtime.
- Tauri capabilities remain `core:default`; no shell, network, dialog, or broad filesystem plugin permission is enabled.
- Native writes remain limited to the application SQLite database, corruption archives beside it, and the new user-triggered `exports` subfolder.
- Inventory and activity code remain read-only. No registry, package, application, or process mutation path exists.

The generated Babylon.js dependency chunks contain upstream CDN fallback URL constants for optional texture decoders. AI City loads no external textures and never invokes those loaders. The production CSP blocks their external script/connect origins, and the packaged-process observation recorded zero TCP connections. This is a dependency string, not an AI City runtime service or download.

Dependency registry URLs in lockfiles and the localhost development URL are build-time metadata, not runtime services.
