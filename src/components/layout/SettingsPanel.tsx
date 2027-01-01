import { Icon } from "../common/Icon";
import { Slider } from "../common/Slider";
import { windowLayers } from "../../services/window/window.service";
import { widgetRegistry } from "../../widgets/registry/widgetRegistry";
import type { AppSettings, ThemeMode, WidgetType, WindowLayer } from "../../widgets/types/widget.types";

export type SettingsSection = "appearance" | "window" | "dashboard" | "startup";
type Props = {
  settings: AppSettings;
  section: SettingsSection;
  onSectionChange: (section: SettingsSection) => void;
  onChange: (settings: AppSettings) => void;
  onLayerChange: (layer: WindowLayer) => void;
  onDockChange: (enabled: boolean) => void;
  onAutostartChange: (enabled: boolean) => void;
  onAddWidget: (type: WidgetType) => void;
  onResetLayout: () => void;
  onClose: () => void;
};

const sections: { id: SettingsSection; label: string }[] = [
  { id: "appearance", label: "Appearance" },
  { id: "window", label: "Window" },
  { id: "dashboard", label: "Dashboard" },
  { id: "startup", label: "Startup" },
];

// `background` mirrors --background in styles.css: a color input needs a literal value.
const themes: { id: ThemeMode; label: string; background: string }[] = [
  { id: "dark", label: "Dark", background: "#0e0f11" },
  { id: "normal", label: "Normal", background: "#f3f3f4" },
  { id: "colored", label: "Colored", background: "#14162a" },
];

export function SettingsPanel({ settings, section, onSectionChange, onChange, onLayerChange, onDockChange, onAutostartChange, onAddWidget, onResetLayout, onClose }: Props) {
  const change = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => onChange({ ...settings, [key]: value });
  const themeBackground = themes.find((theme) => theme.id === settings.theme)?.background;

  return <div className="settings-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="settings-panel" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <header className="settings-header"><h2 id="settings-title">Settings</h2><button className="icon-button" aria-label="Close settings" title="Close settings" onClick={onClose}><Icon name="close" /></button></header>
      <nav className="settings-nav" aria-label="Settings sections">
        {sections.map((item) => <button key={item.id} className={section === item.id ? "selected" : ""} aria-current={section === item.id ? "true" : undefined} onClick={() => onSectionChange(item.id)}>{item.label}</button>)}
      </nav>

      <div className="settings-content">
        {section === "appearance" && <>
          <section className="settings-group"><h3>Theme</h3>
            <div className="theme-options" role="group" aria-label="Theme">{themes.map((theme) => <button key={theme.id} className={settings.theme === theme.id ? "selected" : ""} aria-pressed={settings.theme === theme.id} onClick={() => change("theme", theme.id)}>
              <span className="theme-preview" data-theme={theme.id} aria-hidden="true"><span /><span /><span /></span>{theme.label}
            </button>)}</div>
          </section>
          <label className="setting-row"><strong>Widget opacity</strong><span className="range-row"><Slider min={0.35} max={1} step={0.05} value={settings.widgetOpacity} onChange={(event) => change("widgetOpacity", Number(event.target.value))} /><span>{Math.round(settings.widgetOpacity * 100)}%</span></span></label>
          <label className="setting-row"><strong>Corner radius</strong><span className="range-row"><Slider min={8} max={32} step={1} value={settings.borderRadius} onChange={(event) => change("borderRadius", Number(event.target.value))} /><span>{settings.borderRadius}px</span></span></label>
          <div className="setting-row"><label htmlFor="background"><strong>Background</strong></label><span className="color-row">{settings.dashboardBackground && <button className="text-button" onClick={() => change("dashboardBackground", "")}>Use theme default</button>}<input id="background" type="color" value={settings.dashboardBackground || themeBackground} onChange={(event) => change("dashboardBackground", event.target.value)} /></span></div>
        </>}

        {section === "window" && <>
          <label className="setting-row"><span><strong>Dock to top of screen</strong><small>Shrink Orbis to a bar of widget tabs. Hover a tab to open its widget.</small></span><input type="checkbox" className="switch" checked={settings.dockToTop} onChange={(event) => onDockChange(event.target.checked)} /></label>
          <section className="settings-group"><h3>Window layering</h3><p>{settings.dockToTop ? "Always on top keeps the bar above every window, including full-screen apps. With Normal, other windows can cover it." : "Choose where Orbis sits in relation to other windows."}</p>
            <div className="segmented-control" role="group" aria-label="Window layering">{windowLayers.map((layer) => <button key={layer.id} className={settings.windowLayer === layer.id ? "selected" : ""} aria-pressed={settings.windowLayer === layer.id} onClick={() => onLayerChange(layer.id)}>{layer.label}</button>)}</div>
          </section>
          <label className="setting-row"><span><strong>Show in taskbar</strong></span><input type="checkbox" className="switch" checked={settings.showInTaskbar} onChange={(event) => change("showInTaskbar", event.target.checked)} /></label>
        </>}

        {section === "dashboard" && <>
          <section className="settings-group"><h3>Widgets</h3>
            {settings.widgets.map((widget) => <label className="managed-widget" data-widget={widget.type} key={widget.id}><Icon name={widgetRegistry[widget.type].icon} /><span>{widgetRegistry[widget.type].displayName}</span><input type="checkbox" className="switch" checked={widget.visible} onChange={(event) => onChange({ ...settings, widgets: settings.widgets.map((item) => item.id === widget.id ? { ...item, visible: event.target.checked } : item) })} /></label>)}
          </section>
          <section className="settings-group"><h3>Add widget</h3>
            <div className="add-widget-row">{(Object.keys(widgetRegistry) as WidgetType[]).map((type) => <button key={type} className="secondary-button" title={widgetRegistry[type].description} aria-label={`Add ${widgetRegistry[type].displayName}`} onClick={() => onAddWidget(type)}><Icon name="plus" />{widgetRegistry[type].displayName}</button>)}</div>
          </section>
          <section className="settings-group"><h3>Columns</h3>
            <div className="segmented-control" role="group" aria-label="Columns">{[1, 2, 3, 4].map((columns) => <button key={columns} className={settings.columns === columns ? "selected" : ""} aria-pressed={settings.columns === columns} onClick={() => change("columns", columns)}>{columns}</button>)}</div>
          </section>
          <button className="text-button reset-button" onClick={onResetLayout}>Reset dashboard layout</button>
        </>}

        {section === "startup" && <>
          <label className="setting-row"><span><strong>Start with Windows</strong><small>Launch Orbis when you sign in.</small></span><input type="checkbox" className="switch" checked={settings.startWithWindows} onChange={(event) => onAutostartChange(event.target.checked)} /></label>
          <label className="setting-row"><span><strong>Start minimized</strong><small>Keep Orbis in the tray until you open it.</small></span><input type="checkbox" className="switch" checked={settings.startMinimized} onChange={(event) => change("startMinimized", event.target.checked)} /></label>
        </>}
      </div>
    </section>
  </div>;
}
