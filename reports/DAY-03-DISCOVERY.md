# Day 03 - Discovery Deduplication and Reinstall Restoration

- Date: 2026-07-17
- Starting commit: `7f4bf88` (`Add recoverable SQLite persistence (#2)`)
- Target: Windows 10/11 x64
- Product version: 0.1.0 development checkpoint

## Objective

Reconcile duplicate Win32 and Microsoft Store records only when Windows supplies reliable shared identity evidence, while preserving the exact archived building design and position across uninstall/reinstall and identity reconciliation.

## Implementation

- A Win32 registration adopts the Store package's existing stable ID only when its uninstall registry entry contains the exact same `PackageFamilyName` returned by the Windows Package Manager API.
- Matching names, publishers, categories, versions, or approximate paths do not merge records.
- A reconciled record retains both sources and combines their process-match paths.
- The previous Win32 stable ID is returned as a legacy alias. If only that older ID has a saved layout, the canonical package ID copies its exact building height, style, rotation, district, and coordinates.
- Layout entries are never deleted merely because an application is absent from the current inventory. They remain local for a reliable future identity match.
- The existing placement logic was moved unchanged into one small testable module; no new runtime dependency was added.

## Verification evidence

| Check | Result |
| --- | --- |
| `npm.cmd run check` | Pass |
| Rust tests | 13 passed, 0 failed, 1 explicit live-inventory test ignored by default |
| Reliable deduplication test | Pass: identical explicit package family merged Win32 + Store records |
| Conservative identity test | Pass: identical name/publisher without shared package family remained two records |
| Layout uninstall/reinstall simulation | Pass: absence retained the archive; reliable alias reinstall restored the exact serialized building layout |
| Explicit live Windows inventory smoke | Pass: 85 visible, 46 Win32, 39 packaged, 387 hidden, 0 warnings |
| Live duplicate availability | 0 explicit package-family pairs on this PC; no real duplicate was available to reconcile |
| Live activity smoke | Pass: 12 active buildings; uncertain processes remained Unknown |
| Optimized desktop build | Pass (`tauri build --no-bundle`) |
| Optimized GUI regression | Pass: 85 apps, High mode, 144 FPS reported, 0 runtime exceptions |
| Existing layout archive regression | Pass: all 208 saved layout entries remained present |

The current PC did not contain a Win32/Store pair with the same explicit package-family identity. The merge path is therefore verified by a deterministic unit test, not claimed as a live real-application result. The live inventory and GUI tests verify that the conservative behavior introduces no discovery, activity, rendering, or layout regression on the available machine.

Formal clean Windows 10/11 and wider application-catalog testing remain scheduled for Days 14-15. The published checkpoint installer and portable ZIP remain unchanged by this daily source milestone.

## Day 3 gate

- [x] Cross-source records merge only from an exact Windows package-family identity.
- [x] Similar-looking applications remain separate without that evidence.
- [x] Uninstall simulation retains the archived building layout.
- [x] Reliable reinstall/identity-alias simulation restores the exact design and position.
- [x] Live Windows discovery, activity, optimized GUI, and layout archive regression pass.
- [x] Build, tests, lint, and documentation pass.

Day 3 is complete. Day 4 begins with process-matching and monitoring-failure resilience while preserving Unknown for every ambiguous process.
