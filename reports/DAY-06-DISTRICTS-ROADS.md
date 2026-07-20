# Day 6 — Districts, Roads, and Persistent Layout

Date: 2026-07-20  
Result: Pass

## Delivered

- Eight fixed category district centers remain the deterministic starting point for new building placement.
- Every district now has a deterministic one- or two-segment road route to the system core, with a low-cost emissive center line.
- Existing saved buildings keep their exact district and position even if a later classification result changes.
- The former full-city road grid was replaced by the smaller connected route set; no dependency was added.

## Acceptance evidence

- The frontend executable check proves repeated road generation is byte-for-byte deterministic and that all eight districts have at least one core route.
- The same check creates a Gaming building, refreshes it as Development, and proves the saved district and complete layout remain unchanged.
- Optimized GUI smoke on the current Windows development PC mapped 86 buildings, showed the new connected road surfaces and center lines, and reported 144 FPS in High mode at the captured 1450×825 viewport.
- Screenshot: [day-06-ui.png](day-06-ui.png)

## Automated gate

`npm.cmd run check` passed:

- TypeScript and Vite production build: pass
- Frontend deterministic layout, restoration, road, and monitoring checks: pass
- Rust tests: 14 passed, 0 failed, 1 live inventory test intentionally ignored by the default suite
- Clippy with warnings denied: pass
- Optimized Tauri executable build (`--no-bundle`): pass

## Honest limitations

- GUI and performance evidence is from the current development PC only.
- Roads currently connect district centers to the core; per-building side streets are outside the Day 6 gate.
