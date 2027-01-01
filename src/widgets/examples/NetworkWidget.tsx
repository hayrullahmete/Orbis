import { useCallback, useRef, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { InfoItem } from "../../components/common/InfoItem";
import { Metric } from "../../components/common/Metric";
import { useSystemMetrics } from "../hooks/useSystemMetrics";
import { useVisiblePolling } from "../hooks/useVisiblePolling";
import type { NetworkInfo, WidgetViewProps } from "../types/widget.types";

function rate(bytesPerSecond: number | null | undefined): { value: string; unit?: string } {
  if (bytesPerSecond == null) return { value: "—" };
  if (bytesPerSecond >= 1_000_000) return { value: (bytesPerSecond / 1_000_000).toFixed(1), unit: "MB/s" };
  if (bytesPerSecond >= 10_000) return { value: String(Math.round(bytesPerSecond / 1_000)), unit: "KB/s" };
  if (bytesPerSecond >= 1_000) return { value: (bytesPerSecond / 1_000).toFixed(1), unit: "KB/s" };
  return { value: String(Math.round(bytesPerSecond)), unit: "B/s" };
}

export function NetworkWidget(_props: WidgetViewProps) {
  const root = useRef<HTMLDivElement>(null);
  const metrics = useSystemMetrics();
  const [info, setInfo] = useState<NetworkInfo | null>(null);

  const refresh = useCallback(() => {
    if (!isTauri()) return;
    void invoke<NetworkInfo>("get_network_info").then(setInfo).catch((error: unknown) => {
      console.error("Could not read the network details.", error);
      setInfo(null);
    });
  }, []);
  useVisiblePolling(root, refresh, 5000);

  return <div className="network-widget" ref={root}>
    <dl className="metric-grid" aria-label="Network speed">
      <Metric label="Download" icon="arrow-down" {...rate(metrics?.downloadBytesPerSecond)} />
      <Metric label="Upload" icon="arrow-up" {...rate(metrics?.uploadBytesPerSecond)} />
    </dl>
    <dl className="info-list" aria-label="Connection details">
      <InfoItem label="IP address" value={info?.ipAddress ?? "—"} title={info?.ipAddress ? "Address of this PC on the local network" : undefined} />
      <InfoItem label="Wi-Fi network" value={info ? info.ssid ?? "Not connected" : "—"} title={info?.ssid ?? undefined} />
      <InfoItem label="Signal strength" value={info?.signalPercent == null ? "—" : `${info.signalPercent}%`} detail={info?.signalDbm == null ? undefined : `${info.signalDbm} dBm`} />
    </dl>
  </div>;
}
