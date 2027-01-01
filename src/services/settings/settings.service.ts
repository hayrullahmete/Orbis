import { isTauri } from "@tauri-apps/api/core";
import { LazyStore } from "@tauri-apps/plugin-store";
import { createDefaultWidgets, widgetRegistry } from "../../widgets/registry/widgetRegistry";
import type { AppSettings, ThemeMode, WidgetConfiguration, WidgetInstance, WidgetSize, WidgetType, WindowLayer } from "../../widgets/types/widget.types";

const store = isTauri() ? new LazyStore("settings.json") : null;
const defaults: AppSettings = {
  theme: "dark", widgetOpacity: 0.9, dashboardBackground: "", borderRadius: 18,
  windowLayer: "normal", dockToTop: false, dockAutoHide: false, startMinimized: false, showInTaskbar: true, startWithWindows: false,
  columns: 3, widgets: [],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function validConfiguration(type: WidgetType, value: unknown): WidgetConfiguration {
  if (!isRecord(value) || value.kind !== type) return widgetRegistry[type].createDefaultConfiguration();
  if (type === "clock") return { kind: "clock", timeFormat: value.timeFormat === "12h" ? "12h" : "24h" };
  if (type === "system-monitor") return { kind: "system-monitor" };
  if (type === "bluetooth-devices") return { kind: "bluetooth-devices", showUnknownBattery: value.showUnknownBattery !== false };
  if (type === "volume") return { kind: "volume" };
  if (type === "network") return { kind: "network" };
  if (type === "operations") return { kind: "operations" };
  if (type === "os-metrics") return { kind: "os-metrics" };
  return {
    kind: "welcome",
    title: typeof value.title === "string" ? value.title.slice(0, 64) : "Good to see you.",
    subtitle: typeof value.subtitle === "string" ? value.subtitle.slice(0, 180) : "Your space is ready whenever you are.",
  };
}

function validWidget(value: unknown): WidgetInstance | null {
  if (!isRecord(value) || (value.type !== "clock" && value.type !== "welcome" && value.type !== "system-monitor" && value.type !== "bluetooth-devices" && value.type !== "volume" && value.type !== "network" && value.type !== "operations" && value.type !== "os-metrics")) return null;
  const type = value.type as WidgetType;
  const size: WidgetSize = type === "clock" ? "large" : value.size === "small" || value.size === "large" ? value.size : "medium";
  return {
    id: typeof value.id === "string" ? value.id.slice(0, 100) : `${type}-${crypto.randomUUID()}`,
    type, visible: value.visible !== false, size,
    configuration: validConfiguration(type, value.configuration),
  };
}

export function normalizeSettings(value: unknown): AppSettings {
  if (!isRecord(value)) return { ...defaults, widgets: createDefaultWidgets() };
  const widgets = Array.isArray(value.widgets)
    ? value.widgets.map(validWidget).filter((item): item is WidgetInstance => item !== null)
    : createDefaultWidgets();
  // Earlier versions stored "light" (now "normal") and "system", which falls back to the default.
  const theme: ThemeMode = value.theme === "normal" || value.theme === "light" ? "normal" : value.theme === "colored" ? "colored" : "dark";
  const windowLayer: WindowLayer = value.windowLayer === "top" || value.windowLayer === "bottom" ? value.windowLayer : "normal";
  return {
    theme,
    widgetOpacity: typeof value.widgetOpacity === "number" ? Math.max(0.35, Math.min(1, value.widgetOpacity)) : 0.9,
    dashboardBackground: typeof value.dashboardBackground === "string" && (value.dashboardBackground === "" || /^#[0-9a-f]{6}$/i.test(value.dashboardBackground)) ? value.dashboardBackground : "",
    borderRadius: typeof value.borderRadius === "number" ? Math.max(8, Math.min(32, value.borderRadius)) : 18,
    windowLayer,
    dockToTop: value.dockToTop === true,
    dockAutoHide: value.dockAutoHide === true,
    startMinimized: value.startMinimized === true,
    showInTaskbar: value.showInTaskbar !== false,
    startWithWindows: value.startWithWindows === true,
    columns: typeof value.columns === "number" ? Math.max(1, Math.min(4, Math.round(value.columns))) : 3,
    widgets: widgets.length ? widgets : createDefaultWidgets(),
  };
}

export async function loadSettings(): Promise<AppSettings> {
  if (!store) return { ...defaults, widgets: createDefaultWidgets() };
  try {
    return normalizeSettings(await store.get<unknown>("settings"));
  } catch (error) {
    console.error("Could not restore Orbis settings; using defaults.", error);
    return { ...defaults, widgets: createDefaultWidgets() };
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  if (!store) return;
  await store.set("settings", settings);
  await store.save();
}
