import { invoke, isTauri } from "@tauri-apps/api/core";
import { cursorPosition, getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import type { ThemeMode, WindowLayer } from "../../widgets/types/widget.types";

// In the order the dock's layer button cycles through them.
export const windowLayers: { id: WindowLayer; label: string }[] = [
  { id: "normal", label: "Normal" },
  { id: "top", label: "Always on top" },
  { id: "bottom", label: "Always on bottom" },
];

export async function setWindowLayer(mode: WindowLayer): Promise<void> {
  await invoke("set_window_layer", { mode });
}

/** Ends the app. Closing the window only hides it in the tray. */
export async function exitApp(): Promise<void> {
  await invoke("exit_app");
}

export async function setDockMode(enabled: boolean): Promise<void> {
  await invoke("set_dock_mode", { enabled });
}

export async function setDockHeight(height: number): Promise<void> {
  if (isTauri()) await invoke("set_dock_height", { height });
}

export async function setDockRaised(raised: boolean): Promise<void> {
  if (isTauri()) await invoke("set_dock_raised", { raised });
}

export async function isPointerOverWindow(): Promise<boolean> {
  if (!isTauri()) return false;
  const current = getCurrentWindow();
  const [cursor, position, size] = await Promise.all([cursorPosition(), current.innerPosition(), current.innerSize()]);
  return cursor.x >= position.x && cursor.x < position.x + size.width && cursor.y >= position.y && cursor.y < position.y + size.height;
}

export async function setTaskbarVisible(visible: boolean): Promise<void> {
  await getCurrentWindow().setSkipTaskbar(!visible);
}

export async function setNativeTheme(theme: ThemeMode): Promise<void> {
  await getCurrentWindow().setTheme(theme === "normal" ? "light" : "dark");
}

export async function setAutostart(enabled: boolean): Promise<void> {
  await invoke("set_start_with_windows", { enabled });
}

export async function listenForShowRequest(onShow: () => void): Promise<() => void> {
  return listen("orbis://show-dashboard", onShow);
}

export async function listenForTrayActions(onOpenSettings: () => void, onLayerChanged: (mode: WindowLayer) => void): Promise<() => void> {
  const unlistenSettings = await listen("orbis://open-settings", onOpenSettings);
  const unlistenLayer = await listen<WindowLayer>("orbis://layer-changed", (event) => onLayerChanged(event.payload));
  return () => { unlistenSettings(); unlistenLayer(); };
}
