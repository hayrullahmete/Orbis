# UI

Plain CSS in `src/styles.css`, with class names per component. No CSS modules, utility framework or component library. The look is minimal: flat surfaces, hairline borders, large numbers, thin bars, and controls that stay hidden until needed.

## Themes and tokens

Three themes, set as `data-theme` on `<html>` from `settings.theme`:

- `dark` (default): graphite, monochrome accent.
- `normal`: light, monochrome accent. Stored as `light` before; `normalizeSettings` converts it.
- `colored`: dark background, and each widget is filled with its own color.

Use these variables instead of literal colors:

- Surfaces: `--background`, `--surface`, `--surface-hover`, `--surface-strong`
- Text: `--text-primary`, `--text-secondary`, `--text-muted`
- Other: `--border`, `--accent`, `--on-accent` (content on top of the accent), `--danger`, `--shadow`

The token blocks use `[data-theme="…"]` without `:root`, so the theme previews in the settings panel render with the real values. `--background` is repeated in `themes` in `SettingsPanel.tsx` for the color input; change both together.

In the colored theme, elements with `data-widget="<type>"` get `--tile` (fill) and `--hue` (lighter step, for icons on the background). Cards and dock panels then redefine the tokens above on top of their tile, so widgets need no theme-specific rules. **A new widget type needs a `--tile` and a `--hue`**; keep white text at 4.5:1 or more on the tile.

`App.tsx` also sets `--dashboard-background` (absent for the theme default), `--widget-opacity` (0.35-1) and `--widget-radius` (8-32px) on `<html>`. A custom background stays the same across themes, so text contrast is not guaranteed.

## Layout

- `.window-shell`: rounded, bordered window surface; the native window is transparent and undecorated.
- `.topbar` (48px): `data-tauri-drag-region` area on the left; Add widget (opens the Dashboard settings), Settings, Exit, Minimize and Close to tray on the right. Buttons must stay outside the drag region.
- `.dashboard-scroll`: the only scrolling area of the dashboard. The shell is fixed to the window height, so the top bar always stays visible.
- `.dashboard-grid`: 1-4 columns from `--dashboard-columns`. Large widgets span 2 columns, or 1 when the user picks a single column (`data-columns="1"`), which also applies below the breakpoints; small, medium and large also set a minimum height. Cards in a row share the same height. Clock is always large.
- Breakpoints: 980px limits the grid to 2 columns, 760px forces 1 column. The minimum window is 720x520. Widget layouts use container queries on `.widget-content` instead, because the same widget is shown in cards of any width and in the dock.
- `.settings-panel`: right-hand drawer with Appearance, Window, Dashboard and Startup sections. Changes apply immediately; there is no Save button.
- `.dock-shell` (`DockBar`): used instead of `.window-shell` when `dockToTop` is on; `<html>` gets `data-docked`. A `ResizeObserver` sends its height to the native window, so content must have a natural height: do not use `vh` in it. Tabs open on hover (120 ms) and close 300 ms after the pointer leaves, except while a button is held or a select popup is open. Settings open below the bar and stay until closed. Widgets stay mounted while hidden.
- Dock auto-hide (`dockAutoHide`, button left of Settings): the bar is replaced by `.dock-strip` (4px). Hovering the strip for 150 ms, clicking it or `orbis://show-dashboard` reveals the bar; it collapses with the tabs, or on blur when it was opened without the pointer. Open settings keep it expanded, and it always starts expanded.
- Dock layer button (left of auto-hide): cycles `windowLayers` and names the new layer in a toast. The dock is raised while a toast is visible, otherwise Always on bottom would hide its own notice.
- `.toast`: transient notices, 4 s.

## Widgets

`DashboardGrid` renders the card, its icon and title, and `.widget-actions`: drag handle, S/M/L size, edit and remove. The actions appear on hover, on keyboard focus and while configuring, and are always visible on devices without hover. A widget renders only its content.

- Reordering uses HTML5 drag and drop from the grip button; there is no keyboard alternative.
- Configuration is an inline form shown while `isConfiguring` (Clock, Welcome, Bluetooth). Keep options out of the normal view.
- Cover the loading, empty, unavailable and error states. Show missing values as `—`, never as 0.
- Widgets can be added more than once, so avoid fixed element ids.
- Poll native data with `useVisiblePolling`: dock widgets stay mounted while hidden. `useSystemMetrics` provides the 1 s metrics event.

## Style details

- Font: Segoe UI Variable. Body text is 12-13px and never below 11px; weights 400-600, with 300 for the clock and 700 for today's date and the selected size.
- Radii: 7-10px for controls, `--widget-radius` for cards, 16px for the window.
- Live numbers use `font-variant-numeric: tabular-nums`.
- Transitions are 150-200ms; `prefers-reduced-motion` is handled globally.
- Scrollbars are thin and themed through global `::-webkit-scrollbar` rules; setting `scrollbar-width` or `scrollbar-color` would disable them.
- Icons: add to `IconName` and `Icon.tsx` as 24x24 stroked SVG using `currentColor`. The app has no icon package.
- Reuse `.icon-button`, `.text-button`, `.secondary-button`, `.segmented-control`, `.switch` (on a checkbox), `.select-field` (around a select), `.setting-row`, `.settings-group` and `.widget-setting`.
- Readings use `Metric` inside `.metric-grid` for large numbers and `InfoItem` inside `.info-list` for text; `.level-row` is an icon, a slider and its value, and `.widget-error` an inline error.
- `Slider` is the only range input (`onCommit` fires once a change ends) and `Meter` the only percentage bar (`src/components/common/`). Print the value next to a meter; `critical` turns it to `--danger`.
- Icon-only buttons need `aria-label` and `title`. Focus rings come from the global `:focus-visible` rule; do not remove them.
