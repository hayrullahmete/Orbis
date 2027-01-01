# Infrastructure

All native code is in `src-tauri/src/lib.rs`; `main.rs` only calls `run()`. Windows is the only working target: some `cfg(not(windows))` stubs exist, but `start_bluetooth_monitor` calls COM without a guard.

## IPC

Commands (registered in `generate_handler!`):

| Command | Arguments (JS) | Returns |
|---|---|---|
| `set_window_layer` | `mode: "normal" \| "top" \| "bottom"` | nothing |
| `set_dock_mode` | `enabled` | nothing |
| `set_dock_height` | `height` (CSS px; ignored when not docked) | nothing |
| `set_dock_raised` | `raised` | nothing |
| `subscribe_bluetooth_monitor` / `unsubscribe_bluetooth_monitor` | none | nothing |
| `get_audio_snapshot` | none | `AudioSnapshot` |
| `set_audio_volume` | `volumePercent: 0-100` | `AudioSnapshot` |
| `set_audio_muted` | `muted` | `AudioSnapshot` |
| `set_default_audio_output` | `deviceId` | `AudioSnapshot` |

Fallible commands reject with a plain string. All commands are synchronous, so they run on the main thread: keep them fast, or make slow ones async.

Events (Rust to UI):

| Event | Payload | When |
|---|---|---|
| `orbis://system-metrics` | `SystemMetrics` | every 1 s, always |
| `orbis://bluetooth-devices` | `BluetoothSnapshot` | about every 15 s while subscribed |
| `orbis://open-settings` | none | tray Settings |
| `orbis://show-dashboard` | none | tray Show Dashboard or Settings, second launch; expands an auto-hidden dock |
| `orbis://layer-changed` | layer string | tray layer change, or fallback to normal |

To add native data: define a serializable struct in Rust, mirror it in `widget.types.ts`, then add a command (on demand) or an emitting thread (continuous). For expensive polling, use a subscriber count as Bluetooth does.

App-defined commands need no capability entry. Plugin and core window APIs called from JS do: add them to `src-tauri/capabilities/default.json`. `src-tauri/gen/schemas/` is generated but tracked in git; do not edit it by hand.

## Native features

- **System metrics**: `sysinfo` 0.30 for CPU, RAM and network (summed over all interfaces); PDH `GPU Engine` counters for GPU (summed per adapter and engine type, then the maximum); `GetSystemPowerStatus` for battery. Unavailable values are `None`.
- **Bluetooth**: WinRT enumeration of connected classic and LE devices. Battery comes from `System.Devices.BatteryLife`, falling back to the GATT Battery Service. GATT reads block, so keep this on its own thread.
- **Audio**: Core Audio through COM; each call opens a `ComApartment` guard. `VolumeWidget` polls every 2 s. Changing the default output uses the undocumented `IPolicyConfig` interface through a raw vtable (slot 13), so treat edits there with care and test on a real machine.
- **Window layer**: `apply_layer` clears both flags before setting one. `ensure_topmost` then repeats the request as non-topmost followed by topmost: while another app is in front, Windows was observed dropping the first topmost request even though Tauri reports the flag as set. `LayerState` tracks the active layer for rollback. It is restored in Rust `setup` and again from `App.tsx`.
- **Dock mode**: `set_dock_mode` saves the current bounds, removes the minimum size, resizing and shadow, and centers a 720px wide window at the top of its current monitor. The width is constant; only the height changes, driven by the UI. The dock follows the normal window layer setting, except while a tab panel, the auto-hidden bar or a toast is open: `set_dock_raised` then makes `apply_layer` use Top without changing `LayerState`. Setup re-docks at startup. The default and minimum sizes in `lib.rs` must match `tauri.conf.json`.
- **Single instance**: `tauri-plugin-single-instance` must stay the first registered plugin. A second launch exits and brings the existing window forward, even if hidden or minimized. The lock is per app identifier.
- **Tray and closing**: closing the window hides it; only tray "Exit Orbis" quits.

## Persistence

- Settings: `%APPDATA%\com.orbis.desktop\settings.json`, key `settings`, written by plugin-store 250 ms after a change. Rust reads only `windowLayer` and `dockToTop` from it, so renaming those fields requires changing both sides.
- Pre-dock bounds: key `undockedBounds` in the same file, written by Rust only.
- Window size and position: the window-state plugin (visibility is not restored).
- WebView2 data: `%LOCALAPPDATA%\com.orbis.desktop\EBWebView`.
- There is no settings version. `normalizeSettings` replaces invalid values with defaults and drops unknown fields. Its only migration is the theme: a stored `light` becomes `normal`, and `system` falls back to `dark`.
- Dev and installed builds share the same identifier, hence the same settings and single-instance lock: quit the installed app from the tray before `tauri dev`, or the dev build exits at once. "Start with Windows" enabled from a dev run registers the debug executable.

## Build and release

- `npm run tauri -- build` writes `src-tauri/target/release/bundle/nsis/Orbis_<version>_x64-setup.exe`. NSIS is the only target.
- The version is repeated in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`, and in the lock files `package-lock.json` (twice) and `src-tauri/Cargo.lock`; keep them equal.
- No CI, code signing or updater is configured.
- `package-lock.json` and `Cargo.lock` are tracked. Adding a Win32/WinRT API usually needs a new feature flag on the `windows` crate.
