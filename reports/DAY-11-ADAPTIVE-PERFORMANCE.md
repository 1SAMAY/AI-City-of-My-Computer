# Day 11 — Adaptive Performance Governor

Status: **Complete — 2026-07-20**

## Acceptance evidence

- The governor runs only while quality is automatic; every manual selection disables it.
- Eight consecutive samples below 45 FPS reduce quality by one step.
- Thirty consecutive samples at or above 55 FPS restore one step, never above the hardware recommendation.
- A 15-sample cooldown follows every change, preventing rapid oscillation.
- The executable frontend test verifies brief pressure, sustained pressure, sustained recovery, and the ceiling.
- `npm.cmd run check` passed after the change.

The thresholds are intentionally conservative and rule-based. They do not use machine learning, network access, or GPU claims.
