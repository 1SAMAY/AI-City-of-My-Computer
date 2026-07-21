# Building Size Mapping

Permanent building dimensions use reliable installed size when Windows provides it. Live process activity never permanently resizes a building.

## Normalization

`src/city/buildingDesign.ts` clamps input between 1 MB and 100 GB, applies base-10 logarithmic normalization, and clamps the result to 0…1. Missing, zero, negative, non-finite, or unavailable size uses a neutral 256 MB input and records `sizeSource: "default"`.

```text
normalized = clamp(
  (log10(clampedBytes) - log10(1 MB)) /
  (log10(100 GB) - log10(1 MB)),
  0,
  1
)
```

Height interpolates from 7 units to the smaller of the plot/district and 42-unit global maximum, then applies a bounded district multiplier. Width and depth use normalized footprint scale plus small deterministic ID-seeded variation. Final dimensions are clamped to global limits and `plot size - 2 × setback`.

The stable app ID also chooses among existing category style families. The same identity and metadata therefore produce the same structure. Running state changes only material/emissive activity; CPU and memory are not collected as permanent structural inputs in v0.1.2.
