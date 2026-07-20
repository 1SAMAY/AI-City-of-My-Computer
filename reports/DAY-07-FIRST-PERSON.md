# Day 7 — First-Person Camera

Date: 2026-07-20  
Result: Pass

## Delivered

- A keyboard-accessible **Walk City** control switches the existing Babylon camera into first-person mode.
- Walk mode uses native gravity and collision handling against the ground, every application building, and four invisible city-edge walls.
- `W`, `A`, `S`, and `D` move; pointer drag looks; the same button or `Esc` exits immediately to the free-fly camera.
- No camera bob, easing, or transition animation was introduced, so walk mode behaves the same with Reduced motion enabled.
- Application-list focus jumps are suppressed while walking so UI selection cannot unexpectedly relocate the first-person camera.

## Acceptance evidence

An optimized WebView GUI smoke on the current Windows development PC verified:

- initial state: `fly`, **WALK CITY**, `aria-pressed=false`
- entry with Reduced motion enabled: `walk`, **EXIT WALK MODE**, `aria-pressed=true`
- visible help: `WASD WALK · DRAG LOOK · ESC EXIT WALK`
- trusted `W` key down/up changed the rendered frame (`a550749f594a` to `fbfba87618a6` SHA-256 prefixes)
- `Esc` restored `fly`, **WALK CITY**, `aria-pressed=false`
- High mode reported 144 FPS during the smoke capture
- Screenshot: [day-07-walk-ui.png](day-07-walk-ui.png)

The first visual pass exposed a spawn point too close to the system core. It was moved farther down the center road, rebuilt, and the complete GUI smoke was rerun.

## Automated gate

`npm.cmd run check` passed:

- TypeScript and Vite production build: pass
- Frontend deterministic layout, restoration, road, and monitoring checks: pass
- Rust tests: 14 passed, 0 failed, 1 live inventory test intentionally ignored by the default suite
- Clippy with warnings denied: pass
- Final corrected optimized Tauri executable build (`--no-bundle`): pass

## Honest limitations

- GUI and performance evidence is from the current development PC only.
- Collision behavior was exercised through the native camera configuration and visible walk smoke; a future broader QA pass should include longer manual perimeter and dense-building collision routes.
