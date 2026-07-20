# AI City 15-Day Completion Roadmap

This roadmap continues from the verified vertical slice already shipped. A day is complete only when its exit gate passes; unfinished work moves forward without a completion claim.

| Day | Focus | Exit gate | Status |
| --- | --- | --- | --- |
| 1 | Baseline audit, acceptance gates, ranked issue list | Build/tests pass, release hashes match, privacy boundary is rechecked, remaining work is ranked | Complete (2026-07-16) |
| 2 | SQLite persistence and recovery | Settings and stable layout survive restart; existing localStorage data migrates once; corrupt data recovers safely | Complete (2026-07-17) |
| 3 | Discovery deduplication and reinstall restoration | Win32/Store duplicates are reconciled only with reliable evidence; uninstall/reinstall restores location | Complete (2026-07-17) |
| 4 | Process matching and monitoring resilience | Ambiguous processes remain Unknown; monitoring failure degrades visibly and recovers | Complete (2026-07-20) |
| 5 | Procedural building identity | Stable app attributes produce deterministic, visibly distinct building forms | Complete (2026-07-20) |
| 6 | Roads, districts, and persistent city layout | District placement and road connections are deterministic and remain stable across refreshes | Complete (2026-07-20) |
| 7 | First-person camera | Walk controls, collision boundaries, exit control, and reduced-motion behavior pass a GUI smoke test | Complete (2026-07-20) |
| 8 | Cinematic camera | A cancellable local tour works without overriding user control or causing motion when reduced motion is enabled | Complete (2026-07-20) |
| 9 | Premium Gaming and Development landmarks | Original procedural landmarks are distinct, readable, and use no copied artwork | Complete (2026-07-20) |
| 10 | Hardware probe and automatic initial quality | A local hardware capability result selects a safe initial mode and always allows manual override | Complete (2026-07-20) |
| 11 | Adaptive performance governor | Sustained frame-time pressure downgrades gradually; stable recovery avoids rapid oscillation | Complete (2026-07-20) |
| 12 | UI, onboarding, keyboard, and accessibility | Main workflow is keyboard usable, labels are readable, onboarding explains privacy and controls | Complete (2026-07-20) |
| 13 | Diagnostics, backup/export, and offline security audit | Bounded local diagnostics and backup/export work; runtime network and write boundaries are re-audited | Complete (2026-07-20) |
| 14 | Performance, soak, clean-machine, installer, and portable QA | Available hardware results are recorded honestly; long-run and clean-machine findings are documented | Complete (2026-07-20) |
| 15 | Release candidate | All v0.1 gates pass, docs/artifacts/checksums are current, and the release is tagged on GitHub | Complete (2026-07-20) |

## Daily working rules

- Keep the application offline, read-only, English-only, and Windows 10/11 x64.
- Never guess an application identity; ambiguous or inaccessible processes remain Unknown.
- Preserve stable building identity and archived location across updates, uninstall, and reinstall.
- Prefer one smallest safe implementation over speculative infrastructure.
- Run `npm.cmd run check` every day. Add a live Windows or GUI smoke test when the change affects native discovery, monitoring, rendering, or interaction.
- Record evidence and honest limitations in `reports/`, then commit and push the day's scoped branch.
- Merge each daily PR into `main` after automated checks, milestone tests, regression checks, applicable performance targets, documentation, and the day's acceptance gate pass. Do not wait for manual approval unless a critical blocker, security issue, or major architectural decision appears.
- Use the current development PC during development. Day 14-15 testing must be runnable on future clean Windows 10 and Windows 11 machines; if those machines are unavailable, report the tests as unverified instead of claiming completion.
- Remain unsigned until a valid code-signing certificate is provided.

## Definition of v0.1 complete

Version 0.1 is complete only when every Day 15 release gate passes. Code signing is excluded unless a valid certificate is supplied. Results that require unavailable hardware or a clean Windows machine must be reported as unverified rather than assumed.
