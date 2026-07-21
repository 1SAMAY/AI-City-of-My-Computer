# Building Dimension Rules

> v0.1.2 uses the same logarithmic input with centralized global bounds and square-plot clamps. See [Building Size Mapping](BUILDING_SIZE_MAPPING.md).

Permanent building dimensions use installed application size when Windows supplies a reliable `EstimatedSize` registry value. The value is bounded to 16 TB at the native boundary. Package entries and Win32 entries without a reported size use a documented neutral 256 MB default; AI City does not scan installation folders.

## Normalization

The resolver clamps size to 1 MB through 100 GB and applies logarithmic normalization:

```text
normalized = (log10(clampedBytes) - log10(1 MB))
             / (log10(100 GB) - log10(1 MB))
```

Height begins at 7 units, scales through the normalized value, applies a bounded district multiplier, and is clamped to the plot skyline limit. Width and depth use 50% through 92% of the usable post-setback footprint with a deterministic variation derived from the stable application ID. Minimum widths/depths prevent invisible or needle-like towers.

## District styles

The existing application category selects a bounded set of procedural forms and a skyline multiplier:

- Development: technical rectangular/slab/tapered towers, tallest normal skyline.
- Gaming: faceted arena-like towers, magenta visual material.
- Communication: tapered/faceted towers.
- Creative and Media: slab, faceted, or broadcast-like forms.
- Productivity: restrained rectangular/slab offices.
- Utilities: lower rectangular/industrial forms.
- Other: neutral deterministic form; no guessed category.

The renderer adds a roof cap outside Eco range and a road-facing entrance marker only at nearby High detail. Shared category/state materials supply idle, active, and selected lighting.

## Stability

Installed size influences a new permanent structure only. A saved building is restored as a complete placement, so an application update cannot resize or move it. CPU/memory data is not currently collected and therefore is not invented or used for permanent dimensions. Running state changes only temporary material activity.

Invalid or missing size uses the neutral fallback. Invalid geometry is rejected by plan validation. If Babylon cannot construct one requested procedural mesh, the renderer logs the error and creates a bounded neutral fallback box for that application without aborting the city.
