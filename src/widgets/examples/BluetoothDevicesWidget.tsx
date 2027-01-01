import { useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Meter } from "../../components/common/Meter";
import type { BluetoothSnapshot, WidgetViewProps } from "../types/widget.types";

const emptySnapshot: BluetoothSnapshot = { available: false, devices: [] };

export function BluetoothDevicesWidget({ configuration, isConfiguring, onConfigurationChange }: WidgetViewProps) {
  const [snapshot, setSnapshot] = useState<BluetoothSnapshot | null>(null);
  const showUnknownBattery = configuration.kind === "bluetooth-devices" ? configuration.showUnknownBattery : true;

  useEffect(() => {
    if (!isTauri()) {
      setSnapshot(emptySnapshot);
      return;
    }
    let disposed = false;
    let subscribed = false;
    let unlisten: (() => void) | undefined;
    void listen<BluetoothSnapshot>("orbis://bluetooth-devices", (event) => {
      if (!disposed) setSnapshot(event.payload);
    }).then((stop) => {
      if (disposed) stop();
      else {
        unlisten = stop;
        void invoke("subscribe_bluetooth_monitor").then(() => {
          if (disposed) return invoke("unsubscribe_bluetooth_monitor");
          subscribed = true;
        }).catch((error: unknown) => {
          console.error("Could not start Bluetooth device monitoring.", error);
          if (!disposed) setSnapshot({ available: false, devices: [] });
        });
      }
    }).catch((error: unknown) => {
      console.error("Could not subscribe to Bluetooth device updates.", error);
      if (!disposed) setSnapshot({ available: false, devices: [] });
    });
    return () => {
      disposed = true;
      unlisten?.();
      if (subscribed) void invoke("unsubscribe_bluetooth_monitor").catch((error: unknown) => console.error("Could not stop Bluetooth device monitoring.", error));
    };
  }, []);

  const devices = (snapshot?.devices ?? []).filter((device) => showUnknownBattery || device.batteryPercent !== null);

  return <div className="bluetooth-widget">
    {isConfiguring && <label className="bluetooth-preference">
      <span>Show devices without battery data</span>
      <input
        type="checkbox"
        className="switch"
        checked={showUnknownBattery}
        onChange={(event) => onConfigurationChange({ kind: "bluetooth-devices", showUnknownBattery: event.target.checked })}
      />
    </label>}

    {snapshot === null && <p className="bluetooth-empty">Looking for connected devices…</p>}
    {snapshot?.available === false && <p className="bluetooth-empty">Bluetooth device information is unavailable.</p>}
    {snapshot?.available && devices.length === 0 && <p className="bluetooth-empty">{snapshot.devices.length > 0 ? "No devices with battery data. Use Configure to show them by name." : "No connected Bluetooth devices to show."}</p>}
    {snapshot?.available && devices.length > 0 && <ul className="bluetooth-device-list">
      {devices.map((device, index) => <li className="bluetooth-device" key={`${device.name}-${index}`}>
        <span className="bluetooth-device-name" title={device.name}>{device.name}</span>
        {device.batteryPercent === null
          ? <span className="bluetooth-battery" title="Battery level not reported">—</span>
          : <>
            <Meter percent={device.batteryPercent} critical={device.batteryPercent <= 20} />
            <span className="bluetooth-battery" title="Battery">{device.batteryPercent}%</span>
          </>}
      </li>)}
    </ul>}
  </div>;
}
