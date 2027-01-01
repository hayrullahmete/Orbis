# UI

Plain CSS in `src/styles.css`, with class names per component. No CSS modules, utility framework or component library. The look is quiet and compact: thin borders, soft accent tints, small type.

## Tokens

Use these variables instead of literal colors:

- Surfaces: `--background`, `--surface`, `--surface-hover`, `--surface-strong`
- Text: `--text-primary`, `--text-secondary`, `--text-muted`
- Other: `--border`, `--accent`, `--accent-soft`, `--danger`, `--shadow`

Dark is the default in `:root`. Light values appear **twice**: `:root[data-theme="light"]` and the `prefers-color-scheme: light` block used by System mode. Change both together.

`App.tsx` sets user preferences on `<html>`: `data-theme` (absent for System), `--dashboard-background` (absent for the theme default), `--widget-opacity` (0.35-1), `--widget-radius` (8-32px). A custom background stays the same across themes, so text contrast is not guaranteed.

## Layout

- `.window-shell`: rounded, bordered window surface; the native window is transparent and undecorated.
- `.topbar` (62px): `data-tauri-drag-region` area on the left; Add widget, Settings, Minimize and Close to tray on the right. Buttons must stay outside the drag region.
- `.dashboard-scroll`: the only scrolling area of the dashboard. The shell is fixed to the window height, so the top bar always stays visible.
- `.dashboard-grid`: 1-4 columns from `--dashboard-columns`. Large widgets span 2 columns, or 1 when the user picks a single column (`data-columns="1"`), which also applies below the breakpoints; small, medium and large also set a minimum height. Clock is always large.
- Breakpoints: 980px limits the grid to 2 columns, 860px tightens the clock, 760px forces 1 column. The minimum window is 720x520.
- `.settings-panel`: right-hand drawer with Appearance, Window, Dashboard and Startup sections. Changes apply immediately; there is no Save button.
- `.dock-shell` (`DockBar`): used instead of `.window-shell` when `dockToTop` is on; `<html>` gets `data-docked`. A `ResizeObserver` sends its height to the native window, so content must have a natural height: do not use `vh` in it. Tabs open on hover (120 ms) and close 300 ms after the pointer leaves, except while a button is held or a select popup is open. Settings open below the bar and stay until closed. Widgets stay mounted while hidden.
- Dock auto-hide (`dockAutoHide`, button left of Settings): the bar is replaced by `.dock-strip` (4px). Hovering the strip for 150 ms, clicking it or `orbis://show-dashboard` reveals the bar; it collapses with the tabs, or on blur when it was opened without the pointer. Open settings keep it expanded, and it always starts expanded.
- Dock layer button (left of auto-hide): cycles `windowLayers` and names the new layer in a toast. The dock is raised while a toast is visible, otherwise Always on bottom would hide its own notice.
- `.toast`: transient notices, 4 s.

## Widgets

`DashboardGrid` renders the card, header, icon, drag handle, size select, edit and remove buttons. A widget renders only its content.

- Content padding and height overrides use `.widget-content:has(.my-widget)`.
- Reordering uses HTML5 drag and drop from the grip button; there is no keyboard alternative.
- Configuration is either an inline form shown while `isConfiguring` (Clock, Welcome) or an always-visible control (Bluetooth).
- Cover the loading, empty, unavailable and error states. Show missing values as `—`, never as 0.
- Widgets can be added more than once, so avoid fixed element ids (`VolumeWidget` currently has one).

## Style details

- Font: Segoe UI Variable. Body text is mostly 10-13px, weights 550-650.
- Radii: 7-11px for controls, `--widget-radius` for cards, 22px for the window.
- Live numbers use `font-variant-numeric: tabular-nums`.
- Transitions are 150-200ms; `prefers-reduced-motion` is handled globally.
- Scrollbars are thin and themed through global `::-webkit-scrollbar` rules; setting `scrollbar-width` or `scrollbar-color` would disable them.
- Icons: add to `IconName` and `Icon.tsx` as 24x24 stroked SVG using `currentColor`. The app has no icon package.
- Reuse `.icon-button`, `.text-button`, `.secondary-button`, `.segmented-control`, `.setting-toggle`, `.settings-group` and `.widget-setting`.
- Icon-only buttons need `aria-label` and `title`. Focus rings come from the global `:focus-visible` rule; do not remove them.
