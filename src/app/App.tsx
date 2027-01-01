import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { DashboardGrid } from "../components/layout/DashboardGrid";
import { DockBar } from "../components/layout/DockBar";
import { SettingsPanel, type SettingsSection } from "../components/layout/SettingsPanel";
import { Icon } from "../components/common/Icon";
import { loadSettings, normalizeSettings, saveSettings } from "../services/settings/settings.service";
import { exitApp, listenForTrayActions, setAutostart, setDockMode, setNativeTheme, setTaskbarVisible, setWindowLayer, windowLayers } from "../services/window/window.service";
import { createDefaultWidgets, createWidgetInstance } from "../widgets/registry/widgetRegistry";
import type { AppSettings, WidgetType, WindowLayer } from "../widgets/types/widget.types";

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => normalizeSettings(null));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>("appearance");
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void loadSettings().then(async (restored) => {
      if (!mounted) return;
      setSettings(restored);
      setReady(true);
      if (!isTauri()) return;
      try {
        await setWindowLayer(restored.windowLayer);
      } catch (error) {
        console.error("Could not restore the saved window layer.", error);
        setSettings((current) => ({ ...current, windowLayer: "normal" }));
      }
      if (restored.dockToTop) {
        try { await setDockMode(true); }
        catch (error) { console.error("Could not restore the docked window.", error); setSettings((current) => ({ ...current, dockToTop: false })); }
      }
      try { await setTaskbarVisible(restored.showInTaskbar); }
      catch (error) { console.error("Could not restore taskbar visibility.", error); setSettings((current) => ({ ...current, showInTaskbar: true })); }
      try { await setAutostart(restored.startWithWindows); }
      catch (error) { console.error("Could not restore Windows startup integration.", error); setSettings((current) => ({ ...current, startWithWindows: false })); }
      if (restored.startMinimized) {
        try { await getCurrentWindow().hide(); }
        catch (error) { console.error("Could not start minimized.", error); setNotice("Orbis could not start minimized."); }
      }
    }).catch((error: unknown) => {
      console.error("Could not initialize Orbis settings.", error);
      if (mounted) setReady(true);
    });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    if (settings.dashboardBackground) root.style.setProperty("--dashboard-background", settings.dashboardBackground);
    else root.style.removeProperty("--dashboard-background");
    root.style.setProperty("--widget-opacity", String(settings.widgetOpacity));
    root.style.setProperty("--widget-radius", `${settings.borderRadius}px`);
    if (isTauri()) void setNativeTheme(settings.theme).catch((error: unknown) => console.error("Could not change the native theme.", error));
  }, [settings.theme, settings.dashboardBackground, settings.widgetOpacity, settings.borderRadius, ready]);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-docked", settings.dockToTop);
  }, [settings.dockToTop]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      void saveSettings(settings).catch((error: unknown) => {
        console.error("Could not save Orbis settings.", error);
        setNotice("Settings could not be saved.");
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [settings, ready]);

  useEffect(() => {
    if (!isTauri()) return;
    let disposed = false;
    let cleanup = () => {};
    void listenForTrayActions(
      () => setSettingsOpen(true),
      (windowLayer) => setSettings((current) => ({ ...current, windowLayer })),
    ).then((unlisten) => { if (disposed) unlisten(); else cleanup = unlisten; })
      .catch((error: unknown) => console.error("Could not subscribe to tray actions.", error));
    return () => { disposed = true; cleanup(); };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  async function handleLayerChange(windowLayer: WindowLayer): Promise<boolean> {
    try {
      if (isTauri()) await setWindowLayer(windowLayer);
      setSettings((current) => ({ ...current, windowLayer }));
      return true;
    } catch (error) {
      console.error("Could not change the native window layer.", error);
      setNotice("Window layering could not be changed.");
      return false;
    }
  }

  async function cycleLayer() {
    const index = windowLayers.findIndex((layer) => layer.id === settings.windowLayer);
    const next = windowLayers[(index + 1) % windowLayers.length];
    if (await handleLayerChange(next.id)) setNotice(`Window layer: ${next.label}`);
  }

  async function handleDockChange(dockToTop: boolean) {
    try {
      if (isTauri()) await setDockMode(dockToTop);
      setSettings((current) => ({ ...current, dockToTop }));
      if (dockToTop) setSettingsOpen(false);
    } catch (error) {
      console.error("Could not change the docked window mode.", error);
      setNotice("Docking could not be changed.");
    }
  }

  function handleSettingsChange(next: AppSettings) {
    if (next.showInTaskbar !== settings.showInTaskbar && isTauri()) {
      void setTaskbarVisible(next.showInTaskbar).then(() => setSettings(next)).catch((error: unknown) => {
        console.error("Could not change taskbar visibility.", error);
        setNotice("Taskbar visibility could not be changed.");
      });
      return;
    }
    setSettings(next);
  }

  async function handleAutostartChange(enabled: boolean) {
    try {
      if (isTauri()) await setAutostart(enabled);
      setSettings((current) => ({ ...current, startWithWindows: enabled }));
    } catch (error) {
      console.error("Could not update Windows startup integration.", error);
      setNotice("Windows startup preference could not be changed.");
    }
  }

  function addWidget(type: WidgetType) {
    setSettings((current) => ({ ...current, widgets: [...current.widgets, createWidgetInstance(type)] }));
    setSettingsOpen(false);
  }

  function resetLayout() {
    setSettings((current) => ({ ...current, columns: 3, widgets: createDefaultWidgets() }));
  }

  async function closeWindow() {
    try { await getCurrentWindow().close(); }
    catch (error) { console.error("Could not close the Orbis window.", error); }
  }

  async function handleExit() {
    if (!isTauri()) return;
    // Changes are normally saved after a short delay, which the exit would cut off.
    try { if (ready) await saveSettings(settings); }
    catch (error) { console.error("Could not save Orbis settings before exiting.", error); }
    try { await exitApp(); }
    catch (error) { console.error("Could not exit Orbis.", error); setNotice("Orbis could not be closed."); }
  }

  const overlays = <>
    {settingsOpen && <SettingsPanel settings={settings} section={settingsSection} onSectionChange={setSettingsSection} onChange={handleSettingsChange} onLayerChange={(layer) => void handleLayerChange(layer)} onDockChange={(enabled) => void handleDockChange(enabled)} onAutostartChange={(enabled) => void handleAutostartChange(enabled)} onAddWidget={addWidget} onResetLayout={resetLayout} onClose={() => setSettingsOpen(false)} />}
    {notice && <div className="toast" role="status">{notice}<button aria-label="Dismiss" onClick={() => setNotice(null)}><Icon name="close" /></button></div>}
  </>;

  if (settings.dockToTop) {
    return <DockBar widgets={settings.widgets} autoHide={settings.dockAutoHide} onAutoHideChange={(dockAutoHide) => setSettings((current) => ({ ...current, dockAutoHide }))} windowLayer={settings.windowLayer} onCycleLayer={() => void cycleLayer()} noticeVisible={notice !== null} settingsOpen={settingsOpen} onSettingsOpenChange={setSettingsOpen} onExit={() => void handleExit()} onChange={(widgets) => setSettings((current) => ({ ...current, widgets }))}>{overlays}</DockBar>;
  }

  return <main className="window-shell">
    <header className="topbar">
      <div className="drag-region" data-tauri-drag-region>
        <Icon name="orbit" className="brand-icon" />
        <span className="brand-name">Orbis</span>
      </div>
      <div className="window-actions">
        <button className="icon-button" title="Add widget" aria-label="Add widget" onClick={() => { setSettingsSection("dashboard"); setSettingsOpen(true); }}><Icon name="plus" /></button>
        <button className="icon-button" title="Settings" aria-label="Open settings" onClick={() => setSettingsOpen(true)}><Icon name="settings" /></button>
        <button className="icon-button close-button" title="Exit Orbis" aria-label="Exit Orbis" onClick={() => void handleExit()}><Icon name="exit" /></button>
        <span className="window-actions-divider" />
        <button className="icon-button" aria-label="Minimize" title="Minimize" onClick={() => void getCurrentWindow().minimize().catch((error: unknown) => console.error(error))}><Icon name="minus" /></button>
        <button className="icon-button close-button" aria-label="Close to tray" title="Close to tray" onClick={() => void closeWindow()}><Icon name="close" /></button>
      </div>
    </header>

    <div className="dashboard-scroll"><section className="dashboard-main">
      <DashboardGrid widgets={settings.widgets} columns={settings.columns} onChange={(widgets) => setSettings((current) => ({ ...current, widgets }))} onRemove={(id) => setSettings((current) => ({ ...current, widgets: current.widgets.filter((widget) => widget.id !== id) }))} />
    </section></div>
    {overlays}
  </main>;
}
