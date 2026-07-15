# Checkpoint 01 — Verified vertical slice

- Date: 2026-07-15
- Product: AI City of My Computer 0.1.0
- Publisher: Samay
- Target: Windows 10/11 x64

## Delivered

- Tauri 2 Windows desktop shell with a Babylon.js procedural city.
- Native, read-only discovery of Win32 uninstall entries and launchable packaged applications.
- Conservative component filtering, deterministic rule-based districts, stable version-independent IDs, archived building locations, and evidence-only process matching.
- Search, district and active filters, application inspector, three privacy modes, three manual graphics modes, free-fly controls, and persistent local JSON settings/layout.
- Render-loop pause while minimized and low-frequency background activity sampling.
- Original procedural visual system and original AI City icon; no copied game art or third-party artwork.

## Verification results

All figures below are from the development computer on 2026-07-15; they are not universal performance claims.

| Check | Result |
| --- | --- |
| TypeScript + Vite production build | Pass |
| Rust unit tests | 7 passed, 0 failed, 1 ignored by default; the ignored live test also passed explicitly |
| Clippy | Pass with warnings denied |
| Live inventory smoke | 89 visible: 49 Win32, 40 packaged |
| Hidden component candidates | 393 |
| Inventory warnings | None |
| Activity smoke | 10 matched buildings, 258 unmatched or inaccessible processes kept Unknown |
| GUI startup | Running and responsive after 10 seconds |
| Approximate working set | 36.3 MB during the final release smoke run |
| Selection/privacy/filter interactions | Pass |
| Minimize behavior | `RENDER PAUSED` confirmed while minimized |
| Portable ZIP | Extracted executable launched and remained responsive |
| NSIS installer | Bundle built successfully; intentionally unsigned |

The rendered frontend bundle was approximately 1.19 MB before compression (about 292 KB gzip). The working-set reading and UI check were a short smoke test, not a soak test or formal benchmark.

![Verified AI City interface](ui-smoke.png)

## Honest limits

- No formal 60 FPS/30 FPS benchmark matrix has been run across representative low-, mid-, and high-end hardware.
- Installer and portable artifacts are unsigned and have not yet been tested on a clean Windows virtual machine.
- Registry and packaged-app metadata can contain vendor-specific edge cases. The filter is intentionally conservative but will need field feedback.
- Separate Win32 and Store registrations for the same product can still create two buildings.
- Activity matching intentionally leaves many processes Unknown rather than using unreliable guesses.
- Saved layout is localStorage JSON, not SQLite, and there is no migration tooling yet.

## Deferred milestones

- SQLite persistence and explicit backup/export
- First-person and cinematic cameras
- Premium landmarks, richer roads, and advanced districts
- Automatic hardware profiling and real-time adaptive quality
- Broader evidence sources for process identity without weakening Unknown handling
- Cross-source duplicate reconciliation
- Formal performance, long-run stability, clean-machine installer, and accessibility testing
- Code signing when a valid certificate is supplied

This checkpoint is a real end-to-end foundation. It is not a claim that the complete product vision is finished.
