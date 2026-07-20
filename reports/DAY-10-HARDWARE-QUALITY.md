# Day 10 — Hardware Probe and Initial Quality

Date: 2026-07-20  
Result: Pass

## Delivered

- A new native offline command reads total RAM, logical processor count, and physical core count with the already-installed `sysinfo` dependency.
- The native recommendation is intentionally conservative: Eco below 8 GB RAM or 4 logical processors; Balanced otherwise. It never automatically selects High because GPU memory and capability are not inferred.
- New settings carry an explicit `qualityManual` flag. An automatic profile accepts the local recommendation; any saved or newly selected mode always wins as a manual override.
- Older settings that already contain a valid quality but no flag are migrated as manual, preserving user intent.
- The settings panel shows whether the current value is automatic or manual and exposes the automatic recommendation.
- Probe failure retains the current safe/default setting and leaves the selector usable.

## Acceptance evidence

- Native threshold tests cover low memory, low processor count, the exact Balanced boundary, and high-spec hardware that still remains Balanced without GPU evidence.
- The executable frontend check proves an automatic setting accepts Eco and a manual High setting remains High even when Eco is recommended.
- The optimized app returned this current-PC profile: 15,636 MB RAM, 12 logical processors, 6 physical cores, suggested Balanced, with the explicit reason that GPU memory is unknown.
- The existing High setting appeared as `Manual override · auto suggested balanced` and remained selectable.
- A GUI smoke changed High to Eco successfully, then restored High; direct SQLite inspection confirmed `{"quality":"high","qualityManual":true,"reducedMotion":false}` with the existing privacy value also intact.
- High mode reported 144 FPS before the selector smoke and 136 FPS immediately after restoration.
- The explicit live Windows regression smoke found 86 visible apps (47 Win32, 39 packaged), 380 hidden components, no inventory warnings, 12 active buildings, and 241 Unknown processes.
- Runtime-network and TODO/FIXME/HACK source scans returned no matches in the frontend, native source, HTML, or package manifest.
- Screenshot: [day-10-hardware-ui.png](day-10-hardware-ui.png)

## Automated gate

`npm.cmd run check` passed:

- TypeScript and Vite production build: pass
- Frontend layout, monitoring, cinematic, landmark, and initial-quality checks: pass
- Rust tests: 15 passed, 0 failed, 1 live inventory test intentionally ignored by the default suite
- Clippy with warnings denied: pass
- Optimized Tauri executable build (`--no-bundle`): pass

## Honest limitations

- GUI and performance evidence is from the current development PC only.
- A process-level temporary `APPDATA` override did not redirect Tauri's Windows known-folder app-data path, so a destructive clean-profile GUI test was not attempted. The automatic branch is covered by executable frontend selection logic plus native threshold tests; future clean-machine QA remains scheduled for Day 14.
- GPU model, video memory, battery state, and sustained rendering performance are not part of this safe initial probe. Runtime frame-time adaptation remains Day 11 work.
