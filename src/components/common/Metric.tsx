import { Icon, type IconName } from "./Icon";
import { Meter } from "./Meter";

type Props = { label: string; value: string; unit?: string; icon?: IconName; aside?: string; asideTitle?: string; percent?: number | null; critical?: boolean };

/** One large number inside a `<dl className="metric-grid">`. `aside` is a second reading next to it. */
export function Metric({ label, value, unit, icon, aside, asideTitle, percent, critical }: Props) {
  return <div className="metric">
    <dt>{label}{icon && <Icon name={icon} />}</dt>
    <dd><span>{value}{unit && <small>{unit}</small>}</span>{aside && <span className="metric-aside" title={asideTitle}>{aside}</span>}</dd>
    {percent !== undefined && <Meter percent={percent} critical={critical} />}
  </div>;
}
