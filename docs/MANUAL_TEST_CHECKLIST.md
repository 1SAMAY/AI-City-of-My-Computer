# Manual Test Checklist — v0.1.2

Current-PC evidence date: 2026-07-21. `[x]` means executed for v0.1.2; `[ ]` means unverified. See `TEST_REPORT.md` for scope and limitations.

## Baseline and migration

- [x] Build and launch the isolated optimized candidate.
- [x] Confirm an existing isolated v0.1.1 database stays on Organized grid v0.1.1.
- [x] Preserve that isolated database before clean-profile testing.
- [x] Launch a clean isolated profile and confirm Separated square plots v0.1.2 is selected.
- [x] Confirm startup remains responsive when display-refresh animation samples are suspended.
- [ ] Complete the confirmation/backup migration by pointer input on the final package.
- [ ] Inject a native save failure and confirm old active data remains intact.

## City and interaction

- [x] Inspect overview: multiple square plots per road-bounded block, visible spacing, straight roads/intersections, independent buildings.
- [x] Confirm 86 application rows and active count populated on the current PC.
- [x] Dismiss onboarding with keyboard input.
- [ ] Inspect every district close-up for plot borders, access paths, entrances, curbs, crossings, lights, landmarks, labels, and clipping.
- [ ] Recheck building click/hover/details and application-row focus on the final candidate.
- [ ] Recheck search, district filter, active-only, and every privacy mode.
- [ ] Recheck free-fly, Walk, Tour, reduced motion, and camera collision.
- [ ] Exercise real process start/stop and verify only building activity changes.
- [ ] Exercise real install/uninstall/reinstall and verify stable plot restoration.

## Graphics and performance controls

- [x] Observe Display Refresh at 144 FPS in the isolated 1450 × 825 window.
- [x] Select 30 FPS live; first candidate settled near the requested cap.
- [x] Fix the discovered Auto-vs-30-target issue and cover it with an executable test.
- [ ] Repeat the 30 FPS visual check on the rebuilt final candidate (the automated desktop exposed only WebView shell handles; no visual pass is claimed).
- [ ] Exercise every fixed render scale and FPS option on the final candidate.
- [ ] Exercise Eco/Balanced/High repeatedly while moving through the city.
- [ ] Export final privacy-bounded diagnostics in each quality mode.
- [ ] Repeat minimize/restore and confirm rendering stops/resumes on the final candidate.

## Resolution / Windows scaling matrix

- [ ] 1920 × 1080 at 100%, 125%, 150%, 175%, 200%.
- [ ] 2560 × 1440 at 100%, 125%, 150%, 175%, 200%.
- [ ] 3840 × 2160 at 100%, 125%, 150%, 175%, 200%.
- [ ] Verify text, controls, panel bounds, aspect, selection, hover, camera input, and fullscreen for each available combination.

## Stability

- [ ] Repeated launch/close.
- [ ] Repeated minimize/restore.
- [ ] Rapid process activity changes.
- [ ] Repeated district navigation, search, filters, quality, and scale changes.
- [ ] 30-minute moving-camera run.
- [ ] 60-minute idle run.
- [ ] GPU context-loss recovery where practical.
- [ ] Check mesh/light/building counts for growth.

## Packaging and clean machines

- [x] Verify installer, portable ZIP, source ZIP, and SHA-256 file.
- [x] Extract portable and source packages and verify required contents.
- [ ] Launch the production-identity portable package on a clean profile.
- [x] Verify installer and portable executable are unsigned.
- [ ] Verify the final package opens without a console window.
- [ ] Windows 10 x64 clean-machine install/portable/offline/uninstall.
- [ ] Windows 11 x64 clean-machine install/portable/offline/uninstall.

Unchecked items must remain reported as unverified.
