# City Measurements

`src/config/cityDimensions.ts` is the central source of organized/separated world measurements. One world unit is an internal Babylon unit; values describe relative geometry, not physical metres.

| Measurement | Value | Meaning |
| --- | ---: | --- |
| `worldHalfWidth` / `worldHalfDepth` | 600 / 250 | Valid road/prop bounds around the origin. |
| `mainRoadWidth` | 14 | Four-lane main avenue. |
| `districtRoadWidth` | 10 | District access road. |
| `secondaryRoadWidth` | 8 | Two-lane block road. |
| `serviceRoadWidth` | 6 | One-lane perimeter/service road. |
| `blockWidth` / `blockDepth` | 42 / 34 | Road-bounded block interior. |
| `plotWidth` / `plotDepth` | 9.5 / 15.5 | Retained v0.1.1 rectangular plot. |
| `separatedPlotSize` | 9.5 | v0.1.2 normal square plot edge. |
| `plotColumns` / `plotRows` | 4 / 2 | Normal plots per block. |
| `buildingSpacing` | 0.8 | Minimum visible gap between plot rectangles. |
| `buildingSetback*` | 1.2 | Clear plot margin on every building side. |
| `plotBorderWidth` | 0.16 | Thin visible plot edge. |
| `plotSurfaceHeight` | 0.035 | Small height above ground to avoid z-fighting. |
| `plotAccessWidth` | 2.2 | Entrance-to-road access path. |
| `sidewalkWidth` | 2.2 | Road-side pedestrian strip. |
| `curbWidth` / `curbHeight` | 0.22 / 0.16 | Road-edge curb. |
| `laneWidth` | 3 | Main lane reference. |
| `laneMarkingWidth` | 0.12 | Painted lane line. |
| `intersectionSize` | 14 | Default junction clearance. |
| `crosswalkWidth` | 2.1 | Crossing stripe length. |
| `streetlightSpacing` | 14 | Maximum nominal along-road interval before equal redistribution. |
| `streetlightRoadOffset` | 1.21 | Offset beyond a road edge toward the sidewalk. |
| `minimumBuildingHeight` / `maximumBuildingHeight` | 7 / 42 | Global structural limits before district/plot limits. |
| `minimumBuildingWidth` / `maximumBuildingWidth` | 3.2 / 12 | Global width limits. |
| `minimumBuildingDepth` / `maximumBuildingDepth` | 4.2 / 13.1 | Global depth limits. |

Configuration tests prove both v0.1.1 rectangular plots and v0.1.2 square grids fit inside their blocks, setbacks leave usable building space, lanes fit their roads, and world bounds enclose districts.

