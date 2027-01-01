import type { ComponentType } from "react";

export type WidgetType = "clock" | "welcome" | "system-monitor" | "bluetooth-devices" | "volume";
export type WidgetSize = "small" | "medium" | "large";
export type TimeFormat = "12h" | "24h";
export type ClockConfiguration = { kind: "clock"; timeFormat: TimeFormat };
export type WelcomeConfiguration = { kind: "welcome"; title: string; subtitle: string };
export type SystemMonitorConfiguration = { kind: "system-monitor" };
export type BluetoothDevicesConfiguration = { kind: "bluetooth-devices"; showUnknownBattery: boolean };
export type VolumeConfiguration = { kind: "volume" };
export type WidgetConfiguration = ClockConfiguration | WelcomeConfiguration | SystemMonitorConfiguration | BluetoothDevicesConfiguration | VolumeConfiguration;
export type SystemMetrics = {
  cpuPercent: number | null;
  gpuPercent: number | null;
  memoryPercent: number | null;
  downloadBytesPerSecond: number | null;
  uploadBytesPerSecond: number | null;
  batteryPercent: number | null;
  batteryCharging: boolean | null;
};
export type BluetoothDeviceInfo = { name: string; batteryPercent: number | null };
export type BluetoothSnapshot = { available: boolean; devices: BluetoothDeviceInfo[] };
export type AudioOutputDevice = { id: string; name: string };
export type AudioSnapshot = { available: boolean; outputs: AudioOutputDevice[]; deviceId: string | null; volumePercent: number; muted: boolean };
export type WidgetInstance = { id: string; type: WidgetType; visible: boolean; size: WidgetSize; configuration: WidgetConfiguration };
export type WidgetViewProps = { configuration: WidgetConfiguration; isConfiguring: boolean; onConfigurationChange: (configuration: WidgetConfiguration) => void };
export type WidgetDefinition = {
  id: WidgetType; displayName: string; description: string; icon: "clock" | "sparkles" | "layout" | "bluetooth" | "volume"; version: string;
  defaultWidth: number; defaultHeight: number; minimumWidth: number; minimumHeight: number;
  defaultSize: WidgetSize; createDefaultConfiguration: () => WidgetConfiguration;
  Component: ComponentType<WidgetViewProps>;
};
export type ThemeMode = "dark" | "normal" | "colored";
export type WindowLayer = "normal" | "top" | "bottom";
export type AppSettings = {
  theme: ThemeMode; widgetOpacity: number; dashboardBackground: string; borderRadius: number;
  windowLayer: WindowLayer; dockToTop: boolean; dockAutoHide: boolean; startMinimized: boolean; showInTaskbar: boolean; startWithWindows: boolean;
  columns: number; widgets: WidgetInstance[];
};
