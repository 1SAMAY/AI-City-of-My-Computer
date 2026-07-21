# Road System

> The v0.1.2 road topology remains compatible with v0.1.1; square-plot exclusion and current light rules are documented in [Road and Streetlight System](ROAD_AND_STREETLIGHT_SYSTEM.md).

## Generation

`src/city/organizedCity.ts` generates the immutable road data before allocating buildings. Every road records its ID, type, endpoints, width, lane count, axis direction, reciprocal connections, and sidewalk/streetlight flags.

Road types use the centralized widths below:

| Type | Width | Lanes | Use |
| --- | ---: | ---: | --- |
| Main avenue | 14 | 4 | Cross-city spine |
| District road | 10 | 2 | District center and access |
| Secondary street | 8 | 2 | Interior blocks |
| Service road | 6 | 1 | District perimeter |

Main avenues are straight. District access roads connect to the nearest main avenue. The release does not generate decorative curved roads.

## Intersections

Intersections are derived from shared road endpoints. Their size is the maximum connected road width. Connected IDs are written back symmetrically. Major intersections receive traffic-light sites; roads with at least two lanes receive crosswalk sites.

The renderer shortens road surfaces to intersection edges and renders one intersection surface at a distinct height. This prevents duplicate coplanar road geometry and visible z-fighting.

## Visual geometry

`src/city/organizedRenderer.ts` renders shared thin-instance boxes for:

- road surfaces and intersection slabs;
- two sidewalks and curbs along each segment;
- dashed center lines and main-avenue side lane lines;
- striped crosswalks;
- traffic poles and emissive signals; and
- streetlight poles, arms, and lamp heads.

District entrance signs use eight local dynamic textures. No image, model, texture, or font is downloaded at runtime.

## Streetlights

Streetlights are generated at a uniform calculated step based on the configured 14-unit target spacing and intersection clearance. Main/district roads use both sides; smaller roads alternate sides. Placements within three units of an application entrance are omitted. Major intersections add four corner lights.

All visible pole, arm, and lamp parts are thin instances with shared materials. Eco uses emissive geometry only. Balanced and High reuse a pool of four or eight real point lights respectively, assigned only to the nearest in-range placements. Distant lights never create additional Babylon light objects.

## Validation

Automated validation covers duplicate IDs/geometry, axis alignment, bounds, reciprocal connectivity, whole-network connectivity, road/building intersection, missing block roads, streetlight road references, bounds, and entrance clearance. Plot/building validation additionally prevents a road from passing through a building.
