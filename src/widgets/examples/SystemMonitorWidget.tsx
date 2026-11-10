import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { SystemMetrics, WidgetViewProps } from "../types/widget.types";

const emptyMetrics: SystemMetrics = {
  cpuPercent: null, gpuPercent: null, memoryPercent: null,
  downloadBytesPerSecond: null, uploadBytesPerSecond: null,
  batteryPercent: null, batteryCharging: null,
};

function percent(value: number | null): string {
  return value === null ? "—" : `${Math.round(value)}%`;
}

function rate(value: number | null): string {
  if (value === null) return "—";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} MB/s`;
  if (value >= 10_000) return `${Math.round(value / 1_000)} KB/s`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)} KB/s`;
  return `${Math.round(value)} B/s`;
}

export function SystemMonitorWidget(_props: WidgetViewProps) {
  const [metrics, setMetrics] = useState<SystemMetrics>(emptyMetrics);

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

  const items = [
    { key: "cpu", label: "CPU", value: percent(metrics.cpuPercent) },
    { key: "gpu", label: "GPU", value: percent(metrics.gpuPercent) },
    { key: "memory", label: "RAM", value: percent(metrics.memoryPercent) },
    { key: "upload", label: "↑", value: rate(metrics.uploadBytesPerSecond), detail: "Upload" },
    { key: "download", label: "↓", value: rate(metrics.downloadBytesPerSecond), detail: "Download" },
    { key: "battery", label: "▰", value: percent(metrics.batteryPercent), detail: metrics.batteryCharging === true ? "Charging" : "Battery" },
  ];

  return <div className="system-monitor" aria-label="Live system metrics">
    {items.map((item) => <div className="system-metric" key={item.key} title={item.detail ?? item.label}>
      <span className={`system-metric-label system-metric-${item.key}`} aria-hidden="true">{item.label}</span>
      <strong>{item.value}</strong>
    </div>)}
  </div>;
}
