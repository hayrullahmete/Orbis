import { useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { InfoItem } from "../../components/common/InfoItem";
import { useSystemMetrics } from "../hooks/useSystemMetrics";
import type { DefenderStatus, UpdateStatus, WidgetViewProps, WindowsUpdateStatus } from "../types/widget.types";

const REFRESH_INTERVAL = 10 * 60_000;

function duration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const [days, hours] = [Math.floor(minutes / 1440), Math.floor(minutes / 60) % 24];
  return [days > 0 && `${days}d`, (days > 0 || hours > 0) && `${hours}h`, `${minutes % 60}m`].filter(Boolean).join(" ");
}

function dateTime(milliseconds: number): string {
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(milliseconds);
}

function describeWindowsUpdate(status: WindowsUpdateStatus) {
  const value = status.restartRequired ? "Restart required"
    : status.pending > 0 ? `${status.pending} update${status.pending === 1 ? "" : "s"} available`
    : "Up to date";
  const detail = [status.lastChecked !== null && `Checked ${dateTime(status.lastChecked)}`, status.optional > 0 && `${status.optional} optional`].filter(Boolean).join(" · ");
  return { value, detail, title: status.lastInstalled === null ? undefined : `Last installed ${dateTime(status.lastInstalled)}`, critical: status.restartRequired || status.pending > 0 };
}

function describeDefender(status: DefenderStatus) {
  return {
    value: !status.enabled ? "Protection is off" : status.outOfDate ? "Out of date" : "Up to date",
    detail: status.definitionsUpdated === null ? undefined : `Updated ${dateTime(status.definitionsUpdated)}`,
    title: `Definitions ${status.definitionsVersion}`,
    critical: !status.enabled || status.outOfDate,
  };
}

export function OsMetricsWidget(_props: WidgetViewProps) {
  const uptime = useSystemMetrics()?.uptimeSeconds;
  // undefined while loading, null when it could not be read.
  const [status, setStatus] = useState<UpdateStatus | null | undefined>(isTauri() ? undefined : null);

  useEffect(() => {
    if (!isTauri()) return;
    let disposed = false;
    const refresh = () => void invoke<UpdateStatus>("get_update_status")
      .then((next) => { if (!disposed) setStatus(next); })
      .catch((error: unknown) => { console.error("Could not read the update status.", error); if (!disposed) setStatus(null); });
    refresh();
    const timer = window.setInterval(refresh, REFRESH_INTERVAL);
    return () => { disposed = true; window.clearInterval(timer); };
  }, []);

  const missing = { value: status === undefined ? "Checking…" : "Unavailable" };
  return <dl className="info-list" aria-label="Windows status">
    <InfoItem label="Uptime" value={uptime === undefined ? "—" : duration(uptime)} title="Time since Windows last started" />
    <InfoItem label="Windows Update" {...(status?.windowsUpdate ? describeWindowsUpdate(status.windowsUpdate) : missing)} />
    <InfoItem label="Windows Defender" {...(status?.defender ? describeDefender(status.defender) : missing)} />
  </dl>;
}
