# Day 8 — Cinematic Camera

Date: 2026-07-20  
Result: Pass

## Delivered

- **Start City Tour** begins a deterministic 30-second local orbit with a small altitude variation and a fixed view toward the system core.
- The tour uses a direct trigonometric pose calculation; no animation package or dependency was added.
- Explicit stop, keyboard input, city pointer input, pointer wheel, building selection, and camera-mode changes cancel the tour immediately.
- Enabling Reduced motion stops an active tour and disables the tour control. Starting a tour is refused while Reduced motion is active.
- Starting from walk mode returns to free-fly first so UI and renderer camera state remain synchronized.

## Acceptance evidence

- The executable frontend check proves the tour path repeats exactly after 30 seconds and reaches its expected safe orbit axes.
- Optimized GUI smoke verified Reduced motion produced `disabled=true` and `aria-pressed=false`; the tour could not start.
- With Reduced motion off, the control changed to **STOP CITY TOUR**, `aria-pressed=true`, and two captures 900 ms apart differed.
- A trusted pointer press on the city immediately restored **START CITY TOUR** and `aria-pressed=false`.
- High mode reported 144 FPS during the active-tour state and 143 FPS at the captured frame.
- Screenshot: [day-08-tour-ui.png](day-08-tour-ui.png)

## Automated gate

`npm.cmd run check` passed:

- TypeScript and Vite production build: pass
- Frontend layout, monitoring, and cinematic-path checks: pass
- Rust tests: 14 passed, 0 failed, 1 live inventory test intentionally ignored by the default suite
- Clippy with warnings denied: pass
- Optimized Tauri executable build (`--no-bundle`): pass

## Honest limitations

- GUI and performance evidence is from the current development PC only.
- The first tour is one intentionally simple orbit; multi-stop authored tours are outside the Day 8 gate.
