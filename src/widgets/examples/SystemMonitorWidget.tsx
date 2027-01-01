import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Icon, type IconName } from "../../components/common/Icon";
import { Meter } from "../../components/common/Meter";
import type { SystemMetrics, WidgetViewProps } from "../types/widget.types";

const emptyMetrics: SystemMetrics = {
  cpuPercent: null, gpuPercent: null, memoryPercent: null,
  downloadBytesPerSecond: null, uploadBytesPerSecond: null,
  batteryPercent: null, batteryCharging: null,
};

type Metric = { key: string; label: string; value: string; unit: string; icon?: IconName; percent?: number | null; critical?: boolean };

function usage(key: string, label: string, percent: number | null): Metric {
  return { key, label, percent, value: percent === null ? "—" : String(Math.round(percent)), unit: percent === null ? "" : "%", critical: percent !== null && percent >= 90 };
}

function rate(value: number | null): Pick<Metric, "value" | "unit"> {
  if (value === null) return { value: "—", unit: "" };
  if (value >= 1_000_000) return { value: (value / 1_000_000).toFixed(1), unit: "MB/s" };
  if (value >= 10_000) return { value: String(Math.round(value / 1_000)), unit: "KB/s" };
  if (value >= 1_000) return { value: (value / 1_000).toFixed(1), unit: "KB/s" };
  return { value: String(Math.round(value)), unit: "B/s" };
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

  const charging = metrics.batteryCharging === true;
  // This order keeps related metrics together in the two, three and six column layouts.
  const items: Metric[] = [
    usage("cpu", "CPU", metrics.cpuPercent),
    usage("gpu", "GPU", metrics.gpuPercent),
    usage("memory", "RAM", metrics.memoryPercent),
    { ...usage("battery", charging ? "Charging" : "Battery", metrics.batteryPercent), icon: charging ? "bolt" : undefined, critical: !charging && metrics.batteryPercent !== null && metrics.batteryPercent <= 20 },
    { key: "upload", label: "Upload", icon: "arrow-up", ...rate(metrics.uploadBytesPerSecond) },
    { key: "download", label: "Download", icon: "arrow-down", ...rate(metrics.downloadBytesPerSecond) },
  ];

  return <dl className="system-monitor" aria-label="Live system metrics">
    {items.map((item) => <div className="system-metric" key={item.key}>
      <dt>{item.label}{item.icon && <Icon name={item.icon} />}</dt>
      <dd>{item.value}{item.unit && <small>{item.unit}</small>}</dd>
      {item.percent !== undefined && <Meter percent={item.percent} critical={item.critical} />}
    </div>)}
  </dl>;
}
