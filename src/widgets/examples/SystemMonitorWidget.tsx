import { Metric } from "../../components/common/Metric";
import { useSystemMetrics } from "../hooks/useSystemMetrics";
import type { WidgetViewProps } from "../types/widget.types";

function usage(percent: number | null | undefined) {
  const known = percent ?? null;
  return { percent: known, value: known === null ? "—" : String(Math.round(known)), unit: known === null ? undefined : "%", critical: known !== null && known >= 90 };
}

function temperature(celsius: number | null | undefined, missingReason: string) {
  const known = celsius ?? null;
  return { aside: known === null ? "— °C" : `${Math.round(known)} °C`, asideTitle: known === null ? missingReason : "Temperature" };
}

export function SystemMonitorWidget(_props: WidgetViewProps) {
  const metrics = useSystemMetrics();
  const charging = metrics?.batteryCharging === true;
  const battery = metrics?.batteryPercent ?? null;

  return <dl className="metric-grid system-monitor" aria-label="Live system metrics">
    <Metric label="CPU" {...usage(metrics?.cpuPercent)} {...temperature(metrics?.cpuTemperature, "CPU temperature is not available on this PC.")} />
    <Metric label="GPU" {...usage(metrics?.gpuPercent)} {...temperature(metrics?.gpuTemperature, "GPU temperature is not available.")} />
    <Metric label="RAM" {...usage(metrics?.memoryPercent)} />
    <Metric label={charging ? "Charging" : "Battery"} icon={charging ? "bolt" : undefined} {...usage(battery)} critical={!charging && battery !== null && battery <= 20} />
  </dl>;
}
