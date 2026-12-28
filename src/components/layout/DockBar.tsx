import { useEffect, useRef, useState, type ReactNode } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { Icon } from "../common/Icon";
import { isPointerOverWindow, setDockHeight, setDockRaised } from "../../services/window/window.service";
import { hasConfigurationForm, widgetRegistry } from "../../widgets/registry/widgetRegistry";
import type { WidgetConfiguration, WidgetInstance } from "../../widgets/types/widget.types";

const OPEN_DELAY = 120;
const CLOSE_DELAY = 300;

type Props = {
  widgets: WidgetInstance[];
  settingsOpen: boolean;
  onSettingsOpenChange: (open: boolean) => void;
  onChange: (widgets: WidgetInstance[]) => void;
  children?: ReactNode;
};

// A native select popup is a separate window, so using it looks like leaving the dock.
function isSelectOpen(): boolean {
  try { return document.querySelector("select:open") !== null; }
  catch { return false; }
}

export function DockBar({ widgets, settingsOpen, onSettingsOpenChange, onChange, children }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [configuringId, setConfiguringId] = useState<string | null>(null);
  const shellRef = useRef<HTMLElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const pressed = useRef(false);
  // Stays false for a tab opened from the keyboard, so it is not closed for lack of a pointer.
  const pointerEntered = useRef(false);
  const visibleWidgets = widgets.filter((widget) => widget.visible);
  const active = settingsOpen ? undefined : visibleWidgets.find((widget) => widget.id === openId);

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

  // Hovering does not activate the window, so lift it while a panel is open.
  const panelOpen = active !== undefined;
  useEffect(() => {
    void setDockRaised(panelOpen).catch((error: unknown) => console.error("Could not raise the docked window.", error));
  }, [panelOpen]);

  // Closing a select popup outside the window produces no mouseleave, so check the real cursor too.
  useEffect(() => {
    if (!active || !isTauri()) return;
    const watchdog = window.setInterval(async () => {
      if (!pointerEntered.current || timer.current !== undefined) return;
      const inside = await isPointerOverWindow().catch(() => true);
      if (!inside && timer.current === undefined) scheduleClose();
    }, 500);
    return () => window.clearInterval(watchdog);
  }, [active?.id]);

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
      }
    }, CLOSE_DELAY);
    timer.current = scheduled;
  }

  function cancelTimer() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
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

  return <main ref={shellRef} className="dock-shell" style={{ "--dock-panel-max": `${Math.round(window.screen.availHeight * 0.8)}px` } as React.CSSProperties} onMouseEnter={() => { pointerEntered.current = true; cancelTimer(); }} onMouseLeave={scheduleClose}>
    <header className="dock-bar">
      <nav className="dock-tabs" aria-label="Widgets">
        {visibleWidgets.map((widget) => {
          const definition = widgetRegistry[widget.type];
          return <button key={widget.id} className={`dock-tab${active?.id === widget.id ? " selected" : ""}`} aria-expanded={active?.id === widget.id} onMouseEnter={() => scheduleOpen(widget.id)} onClick={() => openNow(widget.id)}>
            <Icon name={definition.icon} /><span>{definition.displayName}</span>
          </button>;
        })}
      </nav>
      <button className={`icon-button${settingsOpen ? " is-active" : ""}`} title="Settings" aria-label={settingsOpen ? "Close settings" : "Open settings"} onClick={toggleSettings}><Icon name="settings" /></button>
    </header>
    {/* Widgets stay mounted so live data is already there when a tab opens. */}
    {visibleWidgets.map((widget) => {
      const definition = widgetRegistry[widget.type];
      const Widget = definition.Component;
      return <section key={widget.id} className="dock-panel" hidden={active?.id !== widget.id} aria-label={definition.displayName}>
        {hasConfigurationForm(widget.type) && <button className="icon-button dock-edit" aria-label={`Configure ${definition.displayName}`} title="Configure" onClick={() => setConfiguringId(configuringId === widget.id ? null : widget.id)}><Icon name="edit" /></button>}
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
