# Day 04 - Process Matching and Monitoring Resilience

- Date: 2026-07-20
- Starting commit: `faf4238` (`Reconcile reliable app identities (#3)`)
- Target: Windows 10/11 x64
- Product version: 0.1.0 development checkpoint

## Objective

Keep every ambiguous process Unknown and ensure an activity-monitoring failure cannot leave stale active buildings that look current.

## Implementation

- Preserved the existing conservative matcher: equal-strength matches return no application identity and remain Unknown.
- Added deterministic coverage proving an exact executable path outranks install-root evidence, the longest matching install root wins, and unrelated paths remain Unknown.
- Centralized frontend activity application in one small dependency-free function.
- A failed sample now clears every stale active flag and matched-process count, removes active glows, shows `N/A` and `Unavailable`, and leaves the static city usable.
- The existing low-frequency loop continues retrying. The first later success reapplies current activity and shows a visible recovery message.

## Verification evidence

| Check | Result |
| --- | --- |
| `npm.cmd run check` | Pass |
| Frontend checks | Pass: archived-layout restoration plus monitoring failure/recovery state |
| Rust tests | 14 passed, 0 failed, 1 explicit live-inventory test ignored by default |
| Equal process evidence | Pass: ambiguous path returned no identity |
| Evidence priority | Pass: exact executable > longest root > broader root; unrelated path remained Unknown |
| Explicit live Windows inventory/activity smoke | Pass: 86 visible, 380 hidden, 0 warnings, 10 active, 240 Unknown |
| Optimized desktop build | Pass (`tauri build --no-bundle`) |
| Optimized normal-monitoring GUI regression | Pass: 86 apps, High mode, 143-144 FPS reported, samples continued updating |
| Offline and unfinished-marker scans | Pass: no runtime network calls or unfinished-code markers |

The controlled failure/recovery state is verified by the executable frontend check. A real backend failure could not be safely forced on this PC, and the packaged WebView2 IPC bridge is intentionally non-writable, so no production test hook was added merely to inject a failure. The optimized GUI test verifies the normal native monitoring path separately.

Process counts are inherently time-sensitive; the live values above are observations from this test run, not fixed expected totals. Formal long-duration recovery, clean Windows 10/11, and wider process-catalog testing remain scheduled for Days 14-15.

## Day 4 gate

- [x] Equal-strength process matches remain Unknown.
- [x] Stronger exact or more-specific path evidence wins deterministically.
- [x] Monitoring failure clears stale active state and reports unavailable data.
- [x] A later successful sample restores current state and reports recovery.
- [x] Static city, inventory, persistence, and rendering behavior remain available.
- [x] Automated checks, live Windows smoke, optimized GUI regression, and documentation pass.

Day 4 is complete. Day 5 begins with deterministic procedural building identity derived from stable application attributes.
