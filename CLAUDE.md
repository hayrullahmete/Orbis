# Orbis

Windows desktop dashboard: Tauri 2 (Rust) + React 19 + TypeScript + Vite. One frameless, transparent window (`main`) holds a grid of widgets. There is no backend server, router, state library or CSS framework.

Read before working in these areas:
- [INFRASTRUCTURE.md](INFRASTRUCTURE.md): Rust side, IPC commands/events, permissions, persistence, build
- [UI.md](UI.md): design tokens, layout, component and CSS conventions

## Commands

```powershell
npm run tauri dev                 # full app (Vite on 127.0.0.1:1420, strict port)
npm run dev                       # frontend only, in a browser
npx tsc --noEmit -p .             # type-check
npm run build                     # tsc + vite build to dist/
npm run tauri -- build            # NSIS installer
cargo check --locked --manifest-path src-tauri/Cargo.toml
```

There are no tests, linter or formatter. Verify with the type-check, `cargo check`, and by running the app. Cargo may be missing from PATH: add `%USERPROFILE%\.cargo\bin`.

## Layout

- `src/app/App.tsx`: owns all `AppSettings` state, startup restore, debounced save, title bar
- `src/components/layout/`: `DashboardGrid` (cards, reorder, size), `SettingsPanel` (drawer), `DockBar` (replaces the grid when `dockToTop` is on)
- `src/components/common/`: `Icon` (all inline SVG icons), `Slider`, `Meter`, `Metric` (large number), `InfoItem` (label and text)
- `src/services/`: settings load/normalize/save; native window wrappers
- `src/widgets/`: `types/widget.types.ts` (all shared types), `registry/widgetRegistry.ts`, `examples/` (the real widgets, despite the name), `hooks/` (live metrics, polling while visible)
- `src/styles.css`: all styles
- `src-tauri/src/lib.rs`: window, tray, metrics, audio and Bluetooth; `network.rs`, `operations.rs`, `updates.rs`, `sensors.rs` and `startup.rs` hold the rest

## Adding a widget

1. `widget.types.ts`: extend `WidgetType`, add a configuration type with a matching `kind`, add it to `WidgetConfiguration`. For a new icon, also extend the `WidgetDefinition.icon` union.
2. Create the component in `src/widgets/examples/`, taking `WidgetViewProps`; narrow `configuration` by `kind`.
3. Register it in `widgetRegistry.ts`. The settings panel's Add buttons come from the registry.
4. `settings.service.ts`: add the type to the check in `validWidget` and a branch in `validConfiguration`. **TypeScript does not catch this omission**: the widget works until restart, then is dropped on load.
5. If it has an `isConfiguring` form, add the type to `hasConfigurationForm` in `widgetRegistry.ts`.
   Check the widget in both the grid and the dock.
6. Give the type a `--tile` and `--hue` for the Colored theme in `styles.css` (see UI.md).
7. Native data: see INFRASTRUCTURE.md.

## Conventions

- Every new `AppSettings` field needs a default and validation in `normalizeSettings`; stored data is untrusted.
- Guard native calls with `isTauri()` so the frontend still renders in a browser.
- Handle promise rejections: `console.error` for detail, `setNotice` (toast) or inline text for the user. Apply native changes first, then update state.
- In effects using async `listen()`, handle unmount before the promise resolves (`disposed` flag). StrictMode double-mounts in dev.
- Rust structs sent to the UI use `#[serde(rename_all = "camelCase")]` and must match `widget.types.ts` by hand; `Option` becomes `null`.
- UI text is English. Dates and times use the system locale through `Intl`.

## Known gaps

Found by reading the code, not yet fixed. Remove entries once resolved.

- Removing every widget does not persist: an empty list is restored as the default widgets.
- The settings drawer has no Escape handling or focus trap.
- `defaultWidth/Height` and `minimumWidth/Height` in the registry are unused.
- CSP is `null` in `tauri.conf.json`.
