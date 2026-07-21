# City Layout Architecture

> v0.1.2 adds `separated-square-plots-v1` while retaining the architecture below. See [Separated Square Plot Architecture](SEPARATED_BLOCK_ARCHITECTURE.md) for the current one-app-per-square-plot extension.

Version 0.1.1 adds an optional organized layout engine without removing the v0.1.0 engine.

## Data flow

```text
Windows registry + Package Manager API
  -> Rust inventory filtering and stable identity
  -> existing rule-based application category
  -> organized district
  -> deterministic road network
  -> blocks and typed plots
  -> stable plot reconciliation
  -> size-bounded building dimensions
  -> road-facing building placement
  -> streetlight/traffic/crosswalk placement
  -> Babylon rendering and quality controls
```

Rust remains authoritative for discovery, filtering, stable IDs, and process matching. The new TypeScript layout layer never guesses identities or changes classification.

## Coordinate model

All measurements are Babylon world units from `src/config/cityDimensions.ts`. The organized world is 1,200 by 500 units before the ground margin. Eight districts are placed in two rows:

- Gaming, Development, Productivity, Utilities
- Creative, Media, Communication, Other

The `Other` district is the neutral destination for the existing unknown/unclassified application category. It does not infer a category.

## Deterministic topology

The grid contains 416 straight road segments, 249 aligned intersections, 160 blocks, 1,264 application plots, and two whole-block landmark plots. Three vertical and one horizontal main avenues connect all district access roads. The validator rejects disconnected networks, diagonal or zero-length roads, duplicate geometry, missing reciprocal connections, and out-of-bounds endpoints.

Each district has five block columns and four rows. Normal blocks contain four plots across and two plot rows. Gaming and Development each reserve one complete block for the existing procedural landmark so an application cannot overlap it.

## Placement and identity

Applications are sorted by stable ID and allocated compactly within their classified district. A valid previous organized placement wins over a new allocation, including reliable `legacyIds` restoration. Uninstalled applications remain archived with their plot ID; their active building is removed and the plot can be restored on reinstall when available.

An active building is valid only when it:

- references an existing application plot;
- is snapped to the plot position and rotation;
- fits inside the plot after the configured setback;
- stays below the district height limit;
- does not overlap another active building;
- does not intersect any road rectangle; and
- faces the block road through its north/south entrance rule.

## Runtime updates

Process samples call only `updateActivity`, which changes cached shared materials. They do not regenerate layout or recreate meshes. An inventory refresh creates a deterministic pure plan, reconciles existing meshes by a layout signature, adds only new buildings, removes uninstalled buildings, and updates the streetlight buffers. Road, sidewalk, curb, and intersection geometry is not rebuilt.

## Fallback

The saved document records `schemaVersion: 2`, `layoutEngineVersion: "organized-grid-v1"`, and `activeEngine`. A missing or invalid organized plan is rejected before rendering and the legacy map remains available. The City Layout selector can return to the legacy renderer at any time; switching to organized always uses the confirmed backup-and-validate transaction.
