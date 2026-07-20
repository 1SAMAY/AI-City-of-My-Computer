# Layout Migration and Rollback

## Formats

v0.1.0 stored a raw map from stable application ID to building geometry. v0.1.1 recognizes that map as `legacy-v1` and does not silently move it.

The v0.1.1 document is:

```json
{
  "schemaVersion": 2,
  "layoutEngineVersion": "organized-grid-v1",
  "activeEngine": "legacy",
  "legacyLayout": {},
  "organizedLayout": null
}
```

The organized plan contains road/block/plot data plus active and archived application placements. `legacyLayout` remains present after migration for rollback.

## Confirmed regeneration transaction

Selecting Organized Grid from a legacy city or pressing **Regenerate Organized City** performs these steps:

1. Display an explanation that buildings will be repositioned and request confirmation.
2. Export the current settings and full layout to the local exports folder.
3. Generate a deterministic organized plan in memory.
4. Validate topology, plots, buildings, bounds, orientation, and streetlights.
5. Serialize and validate the versioned document again.
6. Write the new layout to SQLite.
7. Only after the write succeeds, update in-memory state and reload the renderer.

If backup, generation, validation, or saving fails, the current document is not replaced. The app shows the error and continues with the existing city.

## Startup fallback

The parser accepts only supported schema/engine values and expected bounded arrays/records. A corrupt or invalid organized plan is discarded before Babylon receives it. The active engine becomes legacy, a warning is shown, and the retained legacy map is used.

Users can choose **Legacy v0.1.0** at any time. This changes only `activeEngine`; the organized plan is retained for a later confirmed switch. SQLite corruption recovery remains the existing native behavior: quarantine the file and create a clean database without touching installed applications.

## Identity retention

Migration copies stable IDs and does not alter discovery records. Organized refresh restores exact IDs first, then reliable `legacyIds`. Uninstall archives a placement. Reinstall reactivates the archived plot when it is still valid and available.
