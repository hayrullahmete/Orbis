import { useState } from "react";
import { Icon, type IconName } from "../common/Icon";
import { widgetRegistry } from "../../widgets/registry/widgetRegistry";
import type { AppSettings, ThemeMode, WidgetType, WindowLayer } from "../../widgets/types/widget.types";

type Section = "appearance" | "window" | "dashboard" | "startup";
type Props = {
  settings: AppSettings;
  onChange: (settings: AppSettings) => void;
  onLayerChange: (layer: WindowLayer) => void;
  onDockChange: (enabled: boolean) => void;
  onAutostartChange: (enabled: boolean) => void;
  onAddWidget: (type: WidgetType) => void;
  onResetLayout: () => void;
  onClose: () => void;
};

const sections: { id: Section; label: string; icon: IconName }[] = [
  { id: "appearance", label: "Appearance", icon: "sparkles" },
  { id: "window", label: "Window", icon: "layout" },
  { id: "dashboard", label: "Dashboard", icon: "settings" },
  { id: "startup", label: "Startup", icon: "clock" },
];

export function SettingsPanel({ settings, onChange, onLayerChange, onDockChange, onAutostartChange, onAddWidget, onResetLayout, onClose }: Props) {
  const [section, setSection] = useState<Section>("appearance");
  const change = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => onChange({ ...settings, [key]: value });

  return <div className="settings-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="settings-panel" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <header className="settings-header"><div><span className="eyebrow">PERSONALIZE YOUR SPACE</span><h2 id="settings-title">Settings</h2></div><button className="icon-button close-settings" aria-label="Close settings" onClick={onClose}><Icon name="close" /></button></header>
      <nav className="settings-nav" aria-label="Settings sections">
        {sections.map((item) => <button key={item.id} className={section === item.id ? "selected" : ""} onClick={() => setSection(item.id)}><Icon name={item.icon} />{item.label}</button>)}
      </nav>

      <div className="settings-content">
        {section === "appearance" && <>
          <section className="settings-group"><h3>Theme</h3><p>Choose how Orbis looks across your dashboard.</p>
            <div className="segmented-control">{(["light", "dark", "system"] as ThemeMode[]).map((theme) => <button key={theme} className={settings.theme === theme ? "selected" : ""} onClick={() => change("theme", theme)}>{theme[0].toUpperCase() + theme.slice(1)}</button>)}</div>
          </section>
          <section className="settings-group"><label htmlFor="opacity"><h3>Widget opacity</h3><p>Adjust the transparency of widget surfaces.</p></label><div className="range-row"><input id="opacity" type="range" min="0.35" max="1" step="0.05" value={settings.widgetOpacity} onChange={(event) => change("widgetOpacity", Number(event.target.value))} /><span>{Math.round(settings.widgetOpacity * 100)}%</span></div></section>
          <section className="settings-group"><label htmlFor="background"><h3>Dashboard background</h3><p>Set the surface color behind your widgets.</p></label><div className="color-row"><input id="background" type="color" value={settings.dashboardBackground || (settings.theme === "light" ? "#f3f5f8" : "#11151d")} onChange={(event) => change("dashboardBackground", event.target.value)} /><button className="text-button" onClick={() => change("dashboardBackground", "")}>Use theme default</button></div></section>
          <section className="settings-group"><label htmlFor="radius"><h3>Border radius</h3><p>Choose the roundness of widget corners.</p></label><div className="range-row"><input id="radius" type="range" min="8" max="32" step="1" value={settings.borderRadius} onChange={(event) => change("borderRadius", Number(event.target.value))} /><span>{settings.borderRadius}px</span></div></section>
        </>}

        {section === "window" && <>
          <label className="setting-toggle"><span><strong>Dock to top of screen</strong><small>Shrink Orbis to a bar of widget tabs. Hover a tab to open its widget.</small></span><input type="checkbox" checked={settings.dockToTop} onChange={(event) => onDockChange(event.target.checked)} /></label>
          <section className="settings-group"><h3>Window layering</h3><p>{settings.dockToTop ? "Always on top keeps the bar above every window, including full-screen apps. With Normal, other windows can cover it." : "Choose where Orbis sits in relation to other windows."}</p><div className="layer-options">{(["normal", "top", "bottom"] as WindowLayer[]).map((layer) => <button key={layer} className={settings.windowLayer === layer ? "selected" : ""} onClick={() => onLayerChange(layer)}>{layer === "top" ? "Always on top" : layer === "bottom" ? "Always on bottom" : "Normal"}</button>)}</div></section>
          <label className="setting-toggle"><span><strong>Start minimized</strong><small>Open in the system tray at launch.</small></span><input type="checkbox" checked={settings.startMinimized} onChange={(event) => change("startMinimized", event.target.checked)} /></label>
          <label className="setting-toggle"><span><strong>Show in taskbar</strong><small>Keep Orbis visible in the Windows taskbar.</small></span><input type="checkbox" checked={settings.showInTaskbar} onChange={(event) => change("showInTaskbar", event.target.checked)} /></label>
        </>}

        {section === "dashboard" && <>
          <section className="settings-group"><h3>Widgets</h3><p>Enable widgets and add more copies to your dashboard.</p>
            {settings.widgets.map((widget) => { const definition = widgetRegistry[widget.type]; return <div className="managed-widget" key={widget.id}><span><strong>{definition.displayName}</strong><small>{definition.description}</small></span><label className="switch"><input type="checkbox" checked={widget.visible} onChange={(event) => onChange({ ...settings, widgets: settings.widgets.map((item) => item.id === widget.id ? { ...item, visible: event.target.checked } : item) })} /><span /></label></div>; })}
            <div className="add-widget-row">{(Object.keys(widgetRegistry) as WidgetType[]).map((type) => <button key={type} onClick={() => onAddWidget(type)}><Icon name={widgetRegistry[type].icon} />Add {widgetRegistry[type].displayName}</button>)}</div>
          </section>
          <section className="settings-group"><label htmlFor="columns"><h3>Grid columns</h3><p>Set the preferred number of dashboard columns.</p></label><select id="columns" value={settings.columns} onChange={(event) => change("columns", Number(event.target.value))}><option value="1">1 column</option><option value="2">2 columns</option><option value="3">3 columns</option><option value="4">4 columns</option></select></section>
          <button className="secondary-button reset-button" onClick={onResetLayout}>Reset dashboard layout</button>
        </>}

        {section === "startup" && <>
          <section className="settings-group"><h3>Startup</h3><p>Choose whether Orbis starts when you sign in to Windows.</p></section>
          <label className="setting-toggle"><span><strong>Start with Windows</strong><small>Launch Orbis when you sign in.</small></span><input type="checkbox" checked={settings.startWithWindows} onChange={(event) => onAutostartChange(event.target.checked)} /></label>
          <label className="setting-toggle"><span><strong>Start minimized</strong><small>Keep the dashboard in the tray until you open it.</small></span><input type="checkbox" checked={settings.startMinimized} onChange={(event) => change("startMinimized", event.target.checked)} /></label>
        </>}
      </div>
      <footer className="settings-footer">Changes save automatically</footer>
    </section>
  </div>;
}
