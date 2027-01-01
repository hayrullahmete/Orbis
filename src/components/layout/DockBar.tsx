import { useEffect, useRef, useState, type ReactNode } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { Icon } from "../common/Icon";
import { isPointerOverWindow, listenForShowRequest, setDockHeight, setDockRaised, windowLayers } from "../../services/window/window.service";
import { hasConfigurationForm, widgetRegistry } from "../../widgets/registry/widgetRegistry";
import type { WidgetConfiguration, WidgetInstance, WindowLayer } from "../../widgets/types/widget.types";

const OPEN_DELAY = 120;
const CLOSE_DELAY = 300;
// Long enough that crossing the strip on the way to another window does not open the bar.
const REVEAL_DELAY = 150;

type Props = {
  widgets: WidgetInstance[];
  autoHide: boolean;
  onAutoHideChange: (enabled: boolean) => void;
  windowLayer: WindowLayer;
  onCycleLayer: () => void;
  noticeVisible: boolean;
  settingsOpen: boolean;
  onSettingsOpenChange: (open: boolean) => void;
  onExit: () => void;
  onChange: (widgets: WidgetInstance[]) => void;
  children?: ReactNode;
};

// A native select popup is a separate window, so using it looks like leaving the dock.
function isSelectOpen(): boolean {
  try { return document.querySelector("select:open") !== null; }
  catch { return false; }
}

export function DockBar({ widgets, autoHide, onAutoHideChange, windowLayer, onCycleLayer, noticeVisible, settingsOpen, onSettingsOpenChange, onExit, onChange, children }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [configuringId, setConfiguringId] = useState<string | null>(null);
  // Starts open even with auto-hide on, so launching Orbis shows more than a strip.
  const [revealed, setRevealed] = useState(true);
  const shellRef = useRef<HTMLElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const pressed = useRef(false);
  // Stays false when opened from the keyboard or tray, so it is not closed for lack of a pointer.
  const pointerEntered = useRef(false);
  const visibleWidgets = widgets.filter((widget) => widget.visible);
  const active = settingsOpen ? undefined : visibleWidgets.find((widget) => widget.id === openId);
  const collapsed = autoHide && !revealed && !settingsOpen;

  // The native window always follows the rendered height, whatever is currently expanded.
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    const observer = new ResizeObserver(() => {
      void setDockHeight(Math.ceil(shell.getBoundingClientRect().height))
        .catch((error: unknown) => console.error("Could not resize the docked window.", error));
    });
    observer.observe(shell);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const press = () => { pressed.current = true; };
    const release = () => { pressed.current = false; };
    const close = () => { window.clearTimeout(timer.current); timer.current = undefined; setOpenId(null); setConfiguringId(null); };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    window.addEventListener("pointerdown", press);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const layerLabel = windowLayers.find((layer) => layer.id === windowLayer)?.label;

  // Hovering does not activate the window, so lift it while a panel or the auto-hidden bar is open.
  // A notice must also be readable when the layer it announces is behind other windows.
  const raised = active !== undefined || (autoHide && !collapsed) || noticeVisible;
  useEffect(() => {
    void setDockRaised(raised).catch((error: unknown) => console.error("Could not raise the docked window.", error));
  }, [raised]);

  // The tray and a second launch ask for the dashboard, and a bare strip would look like nothing happened.
  useEffect(() => {
    if (!isTauri()) return;
    let disposed = false;
    let cleanup = () => {};
    void listenForShowRequest(() => setRevealed(true))
      .then((unlisten) => { if (disposed) unlisten(); else cleanup = unlisten; })
      .catch((error: unknown) => console.error("Could not subscribe to show requests.", error));
    return () => { disposed = true; cleanup(); };
  }, []);

  // A bar revealed without the pointer has no mouseleave to hide it again.
  useEffect(() => {
    if (!autoHide || collapsed) return;
    window.addEventListener("blur", scheduleClose);
    return () => window.removeEventListener("blur", scheduleClose);
  }, [autoHide, collapsed]);

  // Closing a select popup outside the window produces no mouseleave, so check the real cursor too.
  const closesOnLeave = active !== undefined || (autoHide && revealed && !settingsOpen);
  useEffect(() => {
    if (!closesOnLeave || !isTauri()) return;
    const watchdog = window.setInterval(async () => {
      if (!pointerEntered.current || timer.current !== undefined) return;
      const inside = await isPointerOverWindow().catch(() => true);
      if (!inside && timer.current === undefined) scheduleClose();
    }, 500);
    return () => window.clearInterval(watchdog);
  }, [closesOnLeave]);

  function scheduleOpen(id: string) {
    cancelTimer();
    if (settingsOpen) return;
    if (active) setOpenId(id);
    else timer.current = window.setTimeout(() => { timer.current = undefined; setOpenId(id); }, OPEN_DELAY);
  }

  function scheduleClose() {
    window.clearTimeout(timer.current);
    const scheduled = window.setTimeout(async () => {
      const inUse = pressed.current || isSelectOpen() || await isPointerOverWindow().catch(() => false);
      if (timer.current !== scheduled) return;
      if (inUse) scheduleClose();
      else {
        timer.current = undefined;
        pointerEntered.current = false;
        setOpenId(null);
        setConfiguringId(null);
        setRevealed(false);
      }
    }, CLOSE_DELAY);
    timer.current = scheduled;
  }

  function cancelTimer() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  }

  function handleEnter() {
    pointerEntered.current = true;
    cancelTimer();
    if (!collapsed) setRevealed(true);
  }

  function scheduleReveal() {
    pointerEntered.current = true;
    cancelTimer();
    timer.current = window.setTimeout(revealNow, REVEAL_DELAY);
  }

  function revealNow() {
    cancelTimer();
    setRevealed(true);
  }

  function toggleAutoHide() {
    cancelTimer();
    if (!autoHide) {
      // Collapse right away, although the pointer is still over the button.
      pointerEntered.current = false;
      setOpenId(null);
      setConfiguringId(null);
      setRevealed(false);
      onSettingsOpenChange(false);
    }
    onAutoHideChange(!autoHide);
  }

  async function cycleLayer() {
    // Lift first, or the bar would drop behind other windows until the notice appears.
    await setDockRaised(true).catch((error: unknown) => console.error("Could not raise the docked window.", error));
    onCycleLayer();
  }

  function openNow(id: string) {
    cancelTimer();
    onSettingsOpenChange(false);
    setOpenId(id);
  }

  function toggleSettings() {
    cancelTimer();
    setOpenId(null);
    onSettingsOpenChange(!settingsOpen);
  }

  return <main ref={shellRef} className={`dock-shell${collapsed ? " is-collapsed" : ""}`} style={{ "--dock-panel-max": `${Math.round(window.screen.availHeight * 0.8)}px` } as React.CSSProperties} onMouseEnter={handleEnter} onMouseLeave={scheduleClose}>
    {collapsed ? <button className="dock-strip" aria-label="Show the Orbis bar" onMouseEnter={scheduleReveal} onClick={revealNow} /> : <header className="dock-bar">
      <nav className="dock-tabs" aria-label="Widgets">
        {visibleWidgets.map((widget) => {
          const definition = widgetRegistry[widget.type];
          return <button key={widget.id} data-widget={widget.type} className={`dock-tab${active?.id === widget.id ? " selected" : ""}`} aria-expanded={active?.id === widget.id} onMouseEnter={() => scheduleOpen(widget.id)} onClick={() => openNow(widget.id)}>
            <Icon name={definition.icon} /><span>{definition.displayName}</span>
          </button>;
        })}
      </nav>
      <button className="icon-button" title={`Window layer: ${layerLabel}`} aria-label={`Change window layer, now ${layerLabel}`} onClick={() => void cycleLayer()}><Icon name="layers" /></button>
      <button className="icon-button" title={autoHide ? "Keep the bar visible" : "Hide the bar automatically"} aria-label={autoHide ? "Keep the bar visible" : "Hide the bar automatically"} onClick={toggleAutoHide}><Icon name={autoHide ? "pin" : "hide"} /></button>
      <button className={`icon-button${settingsOpen ? " is-active" : ""}`} title="Settings" aria-label={settingsOpen ? "Close settings" : "Open settings"} onClick={toggleSettings}><Icon name="settings" /></button>
      <button className="icon-button close-button" title="Exit Orbis" aria-label="Exit Orbis" onClick={onExit}><Icon name="exit" /></button>
    </header>}
    {/* Widgets stay mounted so live data is already there when a tab opens. */}
    {visibleWidgets.map((widget) => {
      const definition = widgetRegistry[widget.type];
      const Widget = definition.Component;
      return <section key={widget.id} data-widget={widget.type} className="dock-panel" hidden={active?.id !== widget.id} aria-label={definition.displayName}>
        {hasConfigurationForm(widget.type) && <button className={`icon-button dock-edit${configuringId === widget.id ? " is-active" : ""}`} aria-label={`Configure ${definition.displayName}`} title="Configure" onClick={() => setConfiguringId(configuringId === widget.id ? null : widget.id)}><Icon name="edit" /></button>}
        <div className="widget-content">
          <Widget
            configuration={widget.configuration}
            isConfiguring={configuringId === widget.id}
            onConfigurationChange={(configuration: WidgetConfiguration) => onChange(widgets.map((item) => item.id === widget.id ? { ...item, configuration } : item))}
          />
        </div>
      </section>;
    })}
    {children}
  </main>;
}
