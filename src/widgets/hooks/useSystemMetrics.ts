import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { SystemMetrics } from "../types/widget.types";

/** The latest metrics, updated every second; null until the first sample and outside the desktop app. */
export function useSystemMetrics(): SystemMetrics | null {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);

  useEffect(() => {
    if (!isTauri()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void listen<SystemMetrics>("orbis://system-metrics", (event) => {
      if (!disposed) setMetrics(event.payload);
    }).then((stop) => {
      if (disposed) stop();
      else unlisten = stop;
    }).catch((error: unknown) => console.error("Could not subscribe to system metrics.", error));
    return () => { disposed = true; unlisten?.(); };
  }, []);

  return metrics;
}
