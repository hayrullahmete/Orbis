import { useCallback, useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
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

  const volume = draftVolume ?? snapshot?.volumePercent ?? 0;
  return <div className="volume-widget">
    <div className="volume-device-row">
      <label className="visually-hidden" htmlFor="volume-output-device">Audio output</label>
      <select id="volume-output-device" aria-label="Audio output device" value={snapshot?.deviceId ?? ""} disabled={!snapshot?.available || busy || snapshot.outputs.length === 0}
        onChange={(event) => void runCommand("set_default_audio_output", { deviceId: event.target.value })}>
        {snapshot?.outputs.length ? snapshot.outputs.map((output) => <option key={output.id} value={output.id}>{output.name}</option>) : <option value="">{snapshot ? "No audio outputs found" : "Loading audio outputs…"}</option>}
      </select>
      <button type="button" className={`volume-mute${snapshot?.muted ? " is-muted" : ""}`} disabled={!snapshot?.available || busy} aria-pressed={snapshot?.muted ?? false} aria-label={snapshot?.muted ? "Unmute" : "Mute"} title={snapshot?.muted ? "Unmute" : "Mute"}
        onClick={() => void runCommand("set_audio_muted", { muted: !snapshot?.muted })}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" />{snapshot?.muted ? <><path d="m16 9 5 6m0-6-5 6" /></> : <><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></>}</svg>
      </button>
    </div>
    <div className="volume-slider-row">
      <input aria-label="Volume" type="range" min="0" max="100" value={volume} disabled={!snapshot?.available || busy}
        onChange={(event) => setDraftVolume(Number(event.target.value))}
        onPointerUp={(event) => { const value = Number(event.currentTarget.value); setDraftVolume(value); void runCommand("set_audio_volume", { volumePercent: value }); }}
        onKeyUp={(event) => { if (event.key.startsWith("Arrow") || event.key === "Home" || event.key === "End") { const value = Number(event.currentTarget.value); void runCommand("set_audio_volume", { volumePercent: value }); } }} />
      <strong>{volume}%</strong>
    </div>
    {error && <p className="volume-error" role="status">{error}</p>}
  </div>;
}
