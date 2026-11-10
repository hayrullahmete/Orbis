import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import { enable, disable } from "@tauri-apps/plugin-autostart";
import type { ThemeMode, WindowLayer } from "../../widgets/types/widget.types";

export async function setWindowLayer(mode: WindowLayer): Promise<void> {
  await invoke("set_window_layer", { mode });
}

export async function setTaskbarVisible(visible: boolean): Promise<void> {
  await getCurrentWindow().setSkipTaskbar(!visible);
}

export async function setNativeTheme(theme: ThemeMode): Promise<void> {
  await getCurrentWindow().setTheme(theme === "system" ? null : theme);
}

export async function setAutostart(enabled: boolean): Promise<void> {
  if (enabled) await enable();
  else await disable();
}

export async function listenForTrayActions(onOpenSettings: () => void, onLayerChanged: (mode: WindowLayer) => void): Promise<() => void> {
  const unlistenSettings = await listen("orbis://open-settings", onOpenSettings);
  const unlistenLayer = await listen<WindowLayer>("orbis://layer-changed", (event) => onLayerChanged(event.payload));
  return () => { unlistenSettings(); unlistenLayer(); };
}
