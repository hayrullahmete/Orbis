# Orbis

Orbis is a native Windows desktop dashboard built with Tauri 2, React, TypeScript, and Vite. Widgets run inside one frameless, resizable window.

## Requirements

- Node.js and npm
- Rust with the MSVC toolchain
- Microsoft C++ Build Tools and the Windows 10/11 SDK
- WebView2 Runtime (included with supported Windows 11 installations)

## Development

```powershell
npm install
npm run tauri dev
```

If PowerShell cannot find Cargo, add `%USERPROFILE%\.cargo\bin` to PATH and open a new terminal.

## Current features

- Clock, Welcome, System Monitor, Bluetooth Devices, Volume, Network, Operations, and OS Metrics widgets
- Quick controls for Wi-Fi, Bluetooth, microphone, and screen brightness, plus sleep and hibernate
- System uptime, Windows Update, and Windows Defender status
- Widget sizing, visibility, ordering, and persistence, with configuration where a widget supports it
- Dashboard layouts from one to four columns
- Dark (default), Normal, and Colored themes; widget opacity, dashboard background, and corner radius controls
- Normal, Always on Top, and Always on Bottom window modes, also applied in dock mode
- Optional dock mode: a slim bar of widget tabs at the top of the screen that expands on hover
- Single instance: starting Orbis again brings the running window forward
- System tray actions, close-to-tray behavior, and optional Windows startup
- Persistent dashboard settings and native window size/position restoration

## Dock mode

Turn on **Settings → Window → Dock to top of screen**. Orbis shrinks to a bar at the top of the current monitor, with one tab per visible widget. Hover over a tab to open its widget below the bar; move the pointer away to close it. Turning the option off restores the previous window size and position.

**Settings → Window → Window layering** (also in the tray menu) controls how the bar stacks:

- **Always on top**: stays above other windows, including full-screen apps.
- **Normal** (default): other windows and full-screen apps can cover it. Use **Show Dashboard** in the tray menu, or start Orbis again, to bring it forward.
- **Always on bottom**: stays behind other windows.

In every mode, an open widget panel is raised temporarily and returns to the chosen layer when it closes.

## Windows installer

```powershell
npm run tauri -- build
```

The NSIS installer is written to `src-tauri/target/release/bundle/nsis/`. It asks for administrator rights, installs Orbis to `Program Files` for all users, and replaces an older per-user installation while keeping its settings.

The installed app also runs as administrator, which some PCs require for reading the CPU temperature. Windows asks for confirmation at each start, depending on your User Account Control setting. With **Start with Windows** on, Orbis starts at sign-in without asking.

