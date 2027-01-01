/** Thin bar for a percentage. Decorative: always print the value next to it. */
export function Meter({ percent, critical = false }: { percent: number | null; critical?: boolean }) {
  return <span className={`meter${critical ? " is-critical" : ""}`} aria-hidden="true">
    <span style={{ width: `${Math.max(0, Math.min(100, percent ?? 0))}%` }} />
  </span>;
}
