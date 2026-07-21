# Separated Square Plot Architecture

## Intent

`separated-square-plots-v1` extends the verified v0.1.1 organized pipeline. It does not add a second renderer or change native application identity/classification.

```text
Application discovery
→ existing classification
→ district assignment
→ existing road/block grid
→ square plot allocation
→ installed-size dimensions
→ road-facing building placement
→ thin-instanced plot/road props
→ independent Babylon building meshes
```

## Hierarchy

A road-bounded block is not an application plot. A normal block contains a deterministic 4 × 2 grid of square plots; each occupied plot contains one normal application building. Gaming and Development retain one reserved landmark block each.

`CityBlock` records ID, district, grid row/column, center, size, rotation, road connections, plot IDs, reservation state, and block type. `BuildingPlot` records stable ID, block/district, integer grid coordinates, center, rotation, square size, maximum height, road-facing side, entrance, occupancy, and application ID.

## Allocation

Applications are sorted by stable ID. Existing separated placements are reused first. A reliable legacy alias may reclaim an archived plot. During v0.1.1 migration the same logical plot ID is retained when possible, but dimensions are recomputed if rectangular geometry would exceed the square plot.

New apps receive the first free application plot in their classified district. Unknown/unrecognized categories use Other; the layout never changes native classification or guesses process identity. Uninstalled apps remain archived and do not occupy the active plot flag.

## Rendering

Application buildings remain separate Babylon meshes because selection, collision, active state, labels, and details are per application. Plot surfaces, four-edge borders, and occupied access paths are batched into three thin-instance meshes. Roads and street props reuse the v0.1.1 batches.

Activity sampling only changes existing building materials. Inventory refresh reconciles plan data and creates/disposes only changed building meshes; it does not rebuild road geometry.

## Validation and failure

Validation rejects unsupported versions, duplicates, non-finite/zero geometry, overlap, out-of-block plots, identity mismatches, occupancy mismatches, road collisions, building/plot overflow, disconnected roads, and invalid streetlights. Candidate data is saved only after validation.

Failure order is:

1. reject/log the separated plan;
2. use the retained v0.1.1 organized plan when valid;
3. otherwise use v0.1.0 legacy;
4. keep the application running and stored prior data intact.

