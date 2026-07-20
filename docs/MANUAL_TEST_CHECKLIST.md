# Manual Test Checklist - v0.1.1

Record the tester, date, OS build, GPU, display size, artifact checksum, result, and evidence path. Mark unperformed items **Not run** rather than Pass.

## Regression

- [ ] Win32 inventory appears and known system/runtime entries stay hidden.
- [ ] Microsoft Store/packaged applications appear.
- [ ] Ambiguous/unmatched processes remain Unknown.
- [ ] Active state changes without moving or recreating a building.
- [ ] Building click and application-list selection open matching details.
- [ ] Search, district filter, and active-only filter work.
- [ ] All three privacy modes work.
- [ ] Eco, Balanced, and High change quality; manual choice persists.
- [ ] Free-fly, Walk, collision, Esc exit, tour start/cancel, and reduced motion work.
- [ ] Backup and privacy-bounded diagnostic exports succeed.
- [ ] Minimize stops FPS updates/rendering; restore resumes.
- [ ] Offline launch, refresh, and clean shutdown succeed.

## Organized city

- [ ] Eight districts connect to main avenues.
- [ ] Buildings stay inside plots with consistent setbacks and no overlap.
- [ ] Entrances face the nearest block road.
- [ ] Main, district, secondary, and service roads are visually distinct.
- [ ] Intersections align without flicker or duplicate surfaces.
- [ ] Sidewalks, curbs, lane markings, and crosswalks remain aligned.
- [ ] Streetlights follow sidewalks, avoid entrances, and remain evenly distributed.
- [ ] Major intersections show signals and corner lighting.
- [ ] Gaming/Development landmarks occupy reserved blocks.
- [ ] Distant view, nearby view, and tour show stable LOD with no floating objects.

## Migration/recovery

- [ ] A v0.1.0 raw layout starts in Legacy mode unchanged.
- [ ] Organized switch explains movement and can be cancelled.
- [ ] Confirmed switch creates a backup before saving.
- [ ] Restart preserves organized positions and building design.
- [ ] Legacy switch works and retains the organized plan.
- [ ] Corrupt organized JSON falls back without losing the legacy map.
- [ ] Uninstall archives; reliable reinstall restores the same plot.

## Performance/stability

- [ ] Capture diagnostics in Eco, Balanced, and High at 1920x1080 when available.
- [ ] Move continuously through each district and run the tour.
- [ ] Repeatedly refresh and change running processes.
- [ ] Minimize for at least 60 seconds and restore.
- [ ] Run a 30-minute packaged soak.
- [ ] Run an extended soak if time/hardware permits.

## Clean machines

- [ ] Clean Windows 10 x64 installer, offline launch, uninstall.
- [ ] Clean Windows 10 x64 portable extraction and offline launch.
- [ ] Clean Windows 11 x64 installer, offline launch, uninstall.
- [ ] Clean Windows 11 x64 portable extraction and offline launch.

Clean-machine boxes must remain unchecked unless those machines were actually used.
