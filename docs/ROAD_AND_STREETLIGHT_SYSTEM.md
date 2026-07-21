# Road and Streetlight System

## Roads first

`src/city/organizedCity.ts` generates three north/south main avenues, a central east/west avenue, district grids, and district access roads before any application is placed. Every road records ID, type, endpoints, width, lanes, direction, reciprocal connections, sidewalk flag, and streetlight flag.

Endpoints are indexed to create aligned intersections and reciprocal connection lists. The validator checks axis alignment, positive finite geometry, world bounds, duplicate surfaces, reciprocal links, full network connectivity, and road collisions with plots/buildings.

`src/city/organizedRenderer.ts` trims road segments at intersections and renders shared thin-instance batches for surfaces, junctions, sidewalks, curbs, dashed/side markings, crosswalks, traffic poles, and traffic signals. Small height offsets prevent z-fighting.

## Streetlights

Placements use equal steps across each road's usable length after intersection clearance. Main/district roads receive dual sides; smaller roads alternate sides. Major intersections add corner sites.

v0.1.2 rejects candidates inside any plot, within three units of an active entrance, inside a road lane, outside bounds, or without a valid road ID. All distant lamps use shared emissive mesh/material batches. A fixed pool of eight Babylon point lights is created once:

- Eco: 0 enabled real streetlights.
- Balanced: up to 4 near the camera.
- High: up to 8 near the camera.

Camera movement updates thin-instance visibility and pooled lights by coarse position cell, not every operating-system sample. There is never one real point light per lamp.

