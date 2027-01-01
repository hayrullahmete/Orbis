import { useCallback, useRef, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { Icon, type IconName } from "../../components/common/Icon";
import { Slider } from "../../components/common/Slider";
import { useVisiblePolling } from "../hooks/useVisiblePolling";
import type { OperationsSnapshot, WidgetViewProps } from "../types/widget.types";

type Toggle = { key: "wifi" | "bluetooth" | "microphone"; label: string; icon: IconName; offIcon: IconName };

const toggles: Toggle[] = [
  { key: "wifi", label: "Wi-Fi", icon: "wifi", offIcon: "wifi-off" },
  { key: "bluetooth", label: "Bluetooth", icon: "bluetooth", offIcon: "bluetooth-off" },
  { key: "microphone", label: "Microphone", icon: "mic", offIcon: "mic-off" },
];

export function OperationsWidget(_props: WidgetViewProps) {
  const root = useRef<HTMLDivElement>(null);
  const [snapshot, setSnapshot] = useState<OperationsSnapshot | null>(null);
  const [draftBrightness, setDraftBrightness] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(isTauri() ? null : "These controls are available in the Orbis desktop app.");
  // Counts changes, so a reading that started before one cannot put the old value back.
  const changes = useRef(0);

  const refresh = useCallback(() => {
    if (!isTauri()) return;
    const startedAt = changes.current;
    void invoke<OperationsSnapshot>("get_operations_snapshot")
      .then((next) => { if (startedAt === changes.current) setSnapshot(next); })
      .catch((reason: unknown) => { console.error("Could not read the device states.", reason); setError("Device states are unavailable."); });
  }, []);
  useVisiblePolling(root, refresh, 3000);

  async function run(command: string, args?: Record<string, unknown>, applied?: Partial<OperationsSnapshot>) {
    if (busy) return;
    changes.current += 1;
    setBusy(true);
    setError(null);
    try {
      await invoke(command, args);
      if (applied) setSnapshot((current) => current && { ...current, ...applied });
    } catch (reason) {
      console.error(`${command} failed.`, reason);
      setError(typeof reason === "string" ? reason : "Windows could not apply this change.");
    } finally {
      changes.current += 1;
      setDraftBrightness(null);
      setBusy(false);
    }
  }

  function toggle(key: Toggle["key"], enabled: boolean) {
    if (key === "microphone") void run("set_microphone_enabled", { enabled }, { microphone: enabled });
    else void run("set_radio_enabled", { radio: key, enabled }, { [key]: enabled });
  }

  const brightness = draftBrightness ?? snapshot?.brightness ?? null;
  const unavailable = snapshot === null ? undefined : "Not available on this PC";
  return <div className="operations-widget" ref={root}>
    <div className="operation-toggles">
      {toggles.map(({ key, label, icon, offIcon }) => {
        const enabled = snapshot?.[key] ?? null;
        return <label className="operation-toggle" key={key} title={enabled === null ? unavailable : undefined}>
          <Icon name={enabled === false ? offIcon : icon} /><span>{label}</span>
          <input type="checkbox" className="switch" checked={enabled === true} disabled={enabled === null || busy} onChange={(event) => toggle(key, event.target.checked)} />
        </label>;
      })}
    </div>
    <div className="level-row" title={brightness === null ? unavailable : undefined}>
      <Icon name="sun" />
      <Slider aria-label="Screen brightness" min={0} max={100} value={brightness ?? 0} disabled={brightness === null || busy}
        onChange={(event) => setDraftBrightness(Number(event.target.value))}
        onCommit={(percent) => { setDraftBrightness(percent); void run("set_brightness", { percent }, { brightness: percent }); }} />
      <strong>{brightness ?? "—"}{brightness !== null && <small>%</small>}</strong>
    </div>
    <div className="operation-buttons">
      <button type="button" className="secondary-button" disabled={busy || !isTauri()} onClick={() => void run("sleep_computer")}><Icon name="moon" />Sleep</button>
      <button type="button" className="secondary-button" disabled={busy || !isTauri()} onClick={() => void run("hibernate_computer")}><Icon name="snowflake" />Hibernate</button>
    </div>
    {error && <p className="widget-error" role="status">{error}</p>}
  </div>;
}
