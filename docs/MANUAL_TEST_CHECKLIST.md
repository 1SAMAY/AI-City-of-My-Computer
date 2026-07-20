# Manual Test Checklist - v0.1.1

Record the tester, date, OS build, GPU, display size, artifact checksum, result, and evidence path. Mark unperformed items **Not run** rather than Pass.

Current-PC execution: Codex, 2026-07-20, Windows 11 build 26200, approximately 1450x825 isolated test window. Evidence: `reports/v0.1.1-*.png`, `reports/v0.1.1-*-diagnostics.json`, and `TEST_REPORT.md`. Unchecked combined items were not fully executed even if some substeps passed.

## Regression

- [x] Win32 inventory appears and known system/runtime entries stay hidden.
- [x] Microsoft Store/packaged applications appear.
- [x] Ambiguous/unmatched processes remain Unknown.
- [x] Active state changes without moving or recreating a building.
- [x] Building click and application-list selection open matching details.
- [x] Search, district filter, and active-only filter work.
- [x] All three privacy modes work.
- [x] Eco, Balanced, and High change quality; manual choice persists.
- [ ] Free-fly, Walk, collision, Esc exit, tour start/cancel, and reduced motion work.
- [x] Backup and privacy-bounded diagnostic exports succeed.
- [x] Minimize stops FPS updates/rendering; restore resumes.
- [ ] Offline launch, refresh, and clean shutdown succeed.

## Organized city

- [x] Eight districts connect to main avenues.
- [x] Buildings stay inside plots with consistent setbacks and no overlap.
- [x] Entrances face the nearest block road.
- [x] Main, district, secondary, and service roads are visually distinct.
- [x] Intersections align without flicker or duplicate surfaces.
- [x] Sidewalks, curbs, lane markings, and crosswalks remain aligned.
- [x] Streetlights follow sidewalks, avoid entrances, and remain evenly distributed.
- [x] Major intersections show signals and corner lighting.
- [x] Gaming/Development landmarks occupy reserved blocks.
- [x] Distant view, nearby view, and tour show stable LOD with no floating objects.

## Migration/recovery

- [x] A v0.1.0 raw layout starts in Legacy mode unchanged.
- [ ] Organized switch explains movement and can be cancelled.
- [x] Confirmed switch creates a backup before saving.
- [x] Restart preserves organized positions and building design.
- [ ] Legacy switch works and retains the organized plan.
- [ ] Corrupt organized JSON falls back without losing the legacy map.
- [ ] Uninstall archives; reliable reinstall restores the same plot.

## Performance/stability

- [ ] Capture diagnostics in Eco, Balanced, and High at 1920x1080 when available.
- [ ] Move continuously through each district and run the tour.
- [ ] Repeatedly refresh and change running processes.
- [ ] Minimize for at least 60 seconds and restore.
- [x] Run a 30-minute packaged soak. The exact candidate completed 180 samples with PASS; see `reports/v0.1.1-soak-result.json`.
- [ ] Run an extended soak if time/hardware permits.

## Clean machines

- [ ] Clean Windows 10 x64 installer, offline launch, uninstall.
- [ ] Clean Windows 10 x64 portable extraction and offline launch.
- [ ] Clean Windows 11 x64 installer, offline launch, uninstall.
- [ ] Clean Windows 11 x64 portable extraction and offline launch.

Clean-machine boxes must remain unchecked unless those machines were actually used.
