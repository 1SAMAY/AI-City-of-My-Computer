# Layout Migration and Rollback

## Stored document

Schema version remains 2 for compatibility and can retain all generations:

```ts
{
  schemaVersion: 2,
  layoutEngineVersion: "separated-square-plots-v1",
  activeEngine: "legacy" | "organized" | "separated",
  legacyLayout: Record<string, BuildingLayout>,
  organizedLayout: OrganizedCityPlan | null,
  separatedLayout: OrganizedCityPlan | null
}
```

Old schema-v2 documents without `separatedLayout` still parse. Raw v0.1.0 maps still parse as legacy. Stored stable IDs, aliases, metadata-derived seeds, and prior locations are not renamed.

## No silent movement

- Fresh v0.1.2 profile: creates an empty separated plan before inventory reconciliation.
- Existing v0.1.1 profile: remains active on `organized-grid-v1`.
- Existing v0.1.0 raw map: remains legacy.

Choosing an already stored engine only changes `activeEngine` and reloads. Creating separated data requires explicit confirmation because positions may change.

## Confirmed transaction

1. Require a populated current inventory.
2. Explain that application buildings may be repositioned.
3. Require user confirmation.
4. Export settings and the complete current layout document locally.
5. Generate `separated-square-plots-v1` in memory, preferentially retaining logical plot IDs.
6. Recompute only geometry that cannot fit the square plot.
7. Validate the entire candidate.
8. Write the new document only after successful validation.
9. Reload on success.

An exception before the database write leaves the active document unchanged. The old organized and legacy payloads remain in the new document after success.

## Startup recovery

Parsing validates organized and separated candidates independently. If requested separated data is rejected, the active engine becomes organized when its retained candidate is valid, otherwise legacy. Invalid data never reaches Babylon rendering. Notices describe the fallback; physically corrupt SQLite recovery remains handled by the existing native storage layer.
