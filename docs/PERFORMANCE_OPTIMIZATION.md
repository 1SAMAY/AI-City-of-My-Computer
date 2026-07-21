# Performance Optimization

## Static city batching

- Roads, intersections, sidewalks, curbs, markings, crossings, traffic props, streetlight parts, square plot surfaces, borders, and access paths use shared meshes/materials with thin instances.
- Normal application buildings remain separate only where independent selection/activity/collision requires it.
- Streetlights use at most eight pooled real lights; distant bulbs are emissive.
- Building roof/entrance details are distance- and quality-controlled.
- Shadows are disabled in Eco/Balanced and limited to a 1024 map in High.

## Update boundaries

- Activity samples update existing material references only.
- Inventory is never queried from a render callback.
- App reconciliation reuses unchanged building signatures and does not rebuild Babylon road meshes.
- Streetlight visibility updates only after the camera enters another coarse cell or quality changes.
- Materials are cached by category/state; none are created per frame.
- Minimize stops Babylon's loop and changes native sampling to a low-frequency interval.

## Metrics

Once per second the privacy-safe callback records current/average/1% low FPS, render frame time, draw calls, active/visible meshes, active lights, shadow casters, triangles, optional JS heap, city-object count including thin instances, render scale/mode, FPS mode, display estimate, and quality.

Planning scale tests complete 1,000-app generation/validation under the 5-second test bound. This is not a 1,000-building GPU benchmark; see `TEST_REPORT.md`.

