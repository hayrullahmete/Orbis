import { useCallback, useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { Icon } from "../../components/common/Icon";
import { Slider } from "../../components/common/Slider";
import type { AudioSnapshot, WidgetViewProps } from "../types/widget.types";

export function VolumeWidget(_props: WidgetViewProps) {
  const [snapshot, setSnapshot] = useState<AudioSnapshot | null>(null);
  const [draftVolume, setDraftVolume] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await invoke<AudioSnapshot>("get_audio_snapshot");
      setSnapshot(next);
      setError(null);
    } catch (reason) {
      setError(typeof reason === "string" ? reason : "Audio controls are unavailable.");
    }
  }, []);

  useEffect(() => {
    if (!isTauri()) {
      setError("Audio controls are available in the Orbis desktop app.");
      return;
    }
    void refresh();
    const timer = window.setInterval(() => { if (!busy) void refresh(); }, 2000);
    return () => window.clearInterval(timer);
  }, [busy, refresh]);

  async function runCommand(command: string, args?: Record<string, unknown>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      setSnapshot(await invoke<AudioSnapshot>(command, args));
      setDraftVolume(null);
    } catch (reason) {
      setDraftVolume(null);
      setError(typeof reason === "string" ? reason : "Could not update audio settings.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const available = snapshot?.available === true;
  const muted = snapshot?.muted === true;
  const volume = draftVolume ?? snapshot?.volumePercent ?? 0;
  return <div className={`volume-widget${muted ? " is-muted" : ""}`}>
    <div className="level-row">
      <button type="button" className="icon-button" disabled={!available || busy} aria-pressed={muted} aria-label={muted ? "Unmute" : "Mute"} title={muted ? "Unmute" : "Mute"}
        onClick={() => void runCommand("set_audio_muted", { muted: !muted })}><Icon name={muted ? "volume-off" : "volume"} /></button>
      <Slider aria-label="Volume" min={0} max={100} value={volume} disabled={!available || busy}
        onChange={(event) => setDraftVolume(Number(event.target.value))}
        onCommit={(volumePercent) => { setDraftVolume(volumePercent); void runCommand("set_audio_volume", { volumePercent }); }} />
      <strong>{available ? volume : "—"}{available && <small>%</small>}</strong>
    </div>
    <span className="select-field">
      <select aria-label="Audio output device" value={snapshot?.deviceId ?? ""} disabled={!available || busy || snapshot.outputs.length === 0}
        onChange={(event) => void runCommand("set_default_audio_output", { deviceId: event.target.value })}>
        {snapshot?.outputs.length ? snapshot.outputs.map((output) => <option key={output.id} value={output.id}>{output.name}</option>) : <option value="">{snapshot ? "No audio outputs found" : error ? "No audio output" : "Loading audio outputs…"}</option>}
      </select>
    </span>
    {error && <p className="widget-error" role="status">{error}</p>}
  </div>;
}
