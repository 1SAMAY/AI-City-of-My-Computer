# Rendering and Performance

> v0.1.2 adds live resolution/FPS controls and expanded metrics. See [4K Rendering](4K_RENDERING.md) and [Performance Optimization](PERFORMANCE_OPTIMIZATION.md).

## Quality profiles

`src/config/renderQualityProfiles.ts` is the sole source for Eco, Balanced, and High render settings. There is no Ultra mode in v0.1.1.

| Feature | Eco | Balanced | High |
| --- | --- | --- | --- |
| Hardware scale | 1.65 | 1.2 | 1.0 |
| Glow | Off | 20 px / 0.65 | 32 px / 0.72 |
| Real streetlights | 0 | Up to 4 | Up to 8 |
| Streetlight range | 90 | 150 | 240 |
| Building detail | Low | Medium | High |
| Building shadows | Off | Off | 1024 px blurred map |

Fog density is scaled for the 1,200-unit organized world. Engine antialiasing is enabled. Shared rough/specular road materials, emissive window/building materials, glow, fog, and the High directional shadow path provide the night treatment without external textures.

## Cost controls

- Roads, markings, sidewalks, curbs, traffic props, and streetlights use thin instances.
- Category/state building materials are cached and never allocated in the render loop.
- Building roof/entrance details are distance- and quality-limited.
- Real point lights come from a fixed pool and are reassigned only after the camera crosses a 15-unit cell.
- Process activity only changes existing material assignments.
- Inventory refresh reconciles building meshes and never recreates road geometry.
- Babylon frustum culling remains enabled; the organized camera far plane is explicitly sized to the world.
- High shadows are disposed immediately when quality falls to Balanced/Eco.
- The render loop stops while minimized or document-hidden. Monitoring changes from 5 seconds to 30 seconds until restore.

## Measured diagnostics

Once per second the app records current and 30-sample average FPS, Babylon frame time, draw calls, active meshes, enabled lights, active triangle count, JavaScript heap usage when exposed by WebView2, and a city object count including thin instances. These values are included in user-requested privacy-bounded diagnostics.

The adaptive governor consumes the moving average, not one frame. It downgrades after eight sustained samples below 45 FPS, upgrades after 30 samples at 55 FPS or above, changes only one level, observes a 15-sample cooldown, never exceeds the local hardware ceiling, and logs every automatic transition.

See `TEST_REPORT.md` for observations and limitations. A current-PC result is not a guarantee for other hardware.
