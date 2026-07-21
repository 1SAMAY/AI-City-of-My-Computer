# 4K Rendering and Frame Pacing

## Render resolution

`src/renderSettings.ts` resolves render scale independently from Eco/Balanced/High effects. Percentages operate against physical output using device pixel ratio capped at 2; Native uses the full reported ratio.

Auto bases its scale on the central quality profile, physical pixel count, and one of three pressure levels. It applies an additional safe reduction above 3.5 and 7 million physical pixels. Changes call Babylon's hardware scaling and resize immediately; no restart is required.

Auto adapts only after sustained moving-average performance:

- reduce after 8 samples below 87% of target;
- restore after 30 samples at or above 97%;
- wait 15 samples after either change;
- change one resolution level at a time.

The target is the smaller of 60 FPS and the selected software cap, so intentional 30 FPS mode is not treated as a failure. Existing automatic quality changes are not run concurrently with Auto resolution.

## FPS modes

Fixed modes use a small frame limiter around Babylon's requestAnimationFrame loop. Display Refresh uses the browser animation cadence and records a median-based estimate. Sampling has a 750 ms timeout and 60 Hz fallback so suspended animation frames cannot block startup. Unlimited removes the software limiter but cannot bypass WebView/compositor synchronization.

Animations use elapsed time, not a fixed per-frame increment. The render loop still stops exactly while minimized/document-hidden.

## High-DPI UI

The canvas keeps correct CSS aspect/pointer coordinates while Babylon controls its internal buffer. CSS rails use bounded `clamp()` sizing, and 2560-pixel-or-wider viewports receive larger minimum control heights without unbounded panels.

## Verification status

Math and persistence paths are automated. A physical 1080p/1440p/4K × 100–200% DPI matrix was unavailable for v0.1.2; sharpness, hit-testing, and FPS across that matrix remain unverified and are listed in `TEST_REPORT.md`.

