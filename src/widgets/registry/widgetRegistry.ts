import { ClockWidget } from "../examples/ClockWidget";
import { WelcomeWidget } from "../examples/WelcomeWidget";
import { SystemMonitorWidget } from "../examples/SystemMonitorWidget";
import { BluetoothDevicesWidget } from "../examples/BluetoothDevicesWidget";
import { VolumeWidget } from "../examples/VolumeWidget";
import { NetworkWidget } from "../examples/NetworkWidget";
import { OperationsWidget } from "../examples/OperationsWidget";
import { OsMetricsWidget } from "../examples/OsMetricsWidget";
import type { WidgetDefinition, WidgetInstance, WidgetType } from "../types/widget.types";

export const widgetRegistry: Record<WidgetType, WidgetDefinition> = {
  clock: { id: "clock", displayName: "Clock", description: "Local time, date, and month calendar.", icon: "clock", version: "1.0.0", defaultWidth: 2, defaultHeight: 1, minimumWidth: 2, minimumHeight: 1, defaultSize: "large", createDefaultConfiguration: () => ({ kind: "clock", timeFormat: "24h" }), Component: ClockWidget },
  welcome: { id: "welcome", displayName: "Welcome", description: "A personal note with an editable title and subtitle.", icon: "sparkles", version: "1.0.0", defaultWidth: 2, defaultHeight: 1, minimumWidth: 1, minimumHeight: 1, defaultSize: "medium", createDefaultConfiguration: () => ({ kind: "welcome", title: "Good to see you.", subtitle: "Your space is ready whenever you are." }), Component: WelcomeWidget },
  "system-monitor": { id: "system-monitor", displayName: "System Monitor", description: "Live CPU, GPU, memory, and battery usage with temperatures.", icon: "layout", version: "1.0.0", defaultWidth: 2, defaultHeight: 1, minimumWidth: 2, minimumHeight: 1, defaultSize: "large", createDefaultConfiguration: () => ({ kind: "system-monitor" }), Component: SystemMonitorWidget },
  "bluetooth-devices": { id: "bluetooth-devices", displayName: "Bluetooth Devices", description: "Connected Bluetooth devices and reported battery levels.", icon: "bluetooth", version: "1.0.0", defaultWidth: 2, defaultHeight: 2, minimumWidth: 1, minimumHeight: 1, defaultSize: "large", createDefaultConfiguration: () => ({ kind: "bluetooth-devices", showUnknownBattery: true }), Component: BluetoothDevicesWidget },
  volume: { id: "volume", displayName: "Volume", description: "Choose an audio output and control its volume and mute state.", icon: "volume", version: "1.0.0", defaultWidth: 2, defaultHeight: 1, minimumWidth: 1, minimumHeight: 1, defaultSize: "medium", createDefaultConfiguration: () => ({ kind: "volume" }), Component: VolumeWidget },
  network: { id: "network", displayName: "Network", description: "Download and upload speed, IP address, and Wi-Fi signal.", icon: "wifi", version: "1.0.0", defaultWidth: 2, defaultHeight: 1, minimumWidth: 1, minimumHeight: 1, defaultSize: "medium", createDefaultConfiguration: () => ({ kind: "network" }), Component: NetworkWidget },
  operations: { id: "operations", displayName: "Operations", description: "Wi-Fi, Bluetooth, microphone, and brightness controls, plus sleep and hibernate.", icon: "sliders", version: "1.0.0", defaultWidth: 2, defaultHeight: 1, minimumWidth: 1, minimumHeight: 1, defaultSize: "medium", createDefaultConfiguration: () => ({ kind: "operations" }), Component: OperationsWidget },
  "os-metrics": { id: "os-metrics", displayName: "OS Metrics", description: "System uptime, Windows Update, and Windows Defender status.", icon: "shield", version: "1.0.0", defaultWidth: 2, defaultHeight: 1, minimumWidth: 1, minimumHeight: 1, defaultSize: "medium", createDefaultConfiguration: () => ({ kind: "os-metrics" }), Component: OsMetricsWidget },
};

/** Widgets whose component renders a form while `isConfiguring` is set. */
export function hasConfigurationForm(type: WidgetType): boolean {
  return type === "clock" || type === "welcome" || type === "bluetooth-devices";
}

export function createWidgetInstance(type: WidgetType): WidgetInstance {
  const definition = widgetRegistry[type];
  return { id: `${type}-${crypto.randomUUID()}`, type, visible: true, size: definition.defaultSize, configuration: definition.createDefaultConfiguration() };
}

export function createDefaultWidgets(): WidgetInstance[] {
  return [createWidgetInstance("clock"), createWidgetInstance("welcome")];
}
