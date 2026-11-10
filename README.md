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

- Clock and Welcome widgets with per-widget configuration, sizing, visibility, ordering, and persistence
- Light, Dark, and System themes; widget opacity, dashboard background, and corner radius controls
- Normal, Always on Top, and Always on Bottom window modes
- System tray actions, close-to-tray behavior, and optional Windows startup
- Persistent dashboard settings and native window size/position restoration

## Windows installer

```powershell
npm run tauri -- build
```

The NSIS installer is written to `src-tauri/target/release/bundle/nsis/`.

