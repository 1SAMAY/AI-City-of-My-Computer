# Day 15 — Release Candidate

Status: **Complete — 2026-07-20**

## Completed local gates

- Product metadata reports AI City of My Computer 0.1.0, publisher Samay, x64.
- Full source build, frontend tests, Rust tests, Clippy, and live inventory smoke pass.
- Optimized executable and unsigned NSIS installer build successfully.
- Portable contents and SHA-256 values are verified by `scripts/Test-Release.ps1`.
- The final rebuilt executable passed an additional one-minute launch smoke with 12 samples and no premature exit.
- README, build instructions, user guide, release notes, and honest test report are present.
- Runtime source audit and a live process check find no network service or TCP connection.
- Repository license status is explicit; the private repository is not presented as open source.

## Final artifacts

- Installer: 3,023,381 bytes — SHA-256 `AE6BE83407A5351B1A46EAB0C5B4551B29B7E2B10312EBBB77682BDAEE424753`
- Portable ZIP: 3,898,356 bytes — SHA-256 `FBC6254315DA45DA5BB80C6A5CB51BCEE7ED12FAF8F172C9C666AE5A96FACA8D`

## Publication record

- Days 11–15 were published through pull requests #11–#15 after their applicable gates passed.
- The final merged `main` commit is published as the annotated `v0.1.0` tag and GitHub release.
- The installer, portable ZIP, and checksum file are attached to that release.
- Repository visibility was verified as private. The project source has no redistribution license and must not be made public until a license is selected.
