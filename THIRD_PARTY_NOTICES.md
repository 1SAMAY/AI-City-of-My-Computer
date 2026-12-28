# Third-Party Software Notices

AI City of My Computer v0.4.0 includes open-source software. Project source remains privately licensed, but the following third-party licenses continue to apply to their components.

## Runtime dependencies

| Component | Resolved version | License |
| --- | --- | --- |
| Babylon.js Core | 8.56.2 | Apache-2.0 |
| Tauri API | 2.11.1 | Apache-2.0 OR MIT |
| Tauri (Rust) | 2.11.5 | Apache-2.0 OR MIT |
| serde | 1.0.228 | MIT OR Apache-2.0 |
| serde_json | 1.0.150 | MIT OR Apache-2.0 |
| rusqlite | 0.40.1 | MIT |
| sysinfo | 0.39.6 | MIT |
| windows-collections | 0.3.2 | MIT OR Apache-2.0 |
| windows-rs | 0.62.2 | MIT OR Apache-2.0 |
| winreg | 0.56.0 | MIT |

SQLite, bundled through rusqlite, is in the public domain. Complete resolved dependency metadata is recorded in `package-lock.json` and `src-tauri/Cargo.lock`; dependency source distributions contain their respective license texts.

Build-only tools include Tauri CLI 2.11.4 (Apache-2.0 OR MIT), Vite 6.4.3 (MIT), and TypeScript 5.6.3 (Apache-2.0). No third-party artwork, models, textures, game assets, or remote media are bundled.
