/** A label with a text value inside a `<dl className="info-list">`. */
export function InfoItem({ label, value, detail, title, critical = false }: { label: string; value: string; detail?: string; title?: string; critical?: boolean }) {
  return <div className={`info-item${critical ? " is-critical" : ""}`}>
    <dt>{label}</dt>
    <dd title={title}><span>{value}</span>{detail && <small>{detail}</small>}</dd>
  </div>;
}
