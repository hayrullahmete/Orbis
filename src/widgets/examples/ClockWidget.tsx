import { useEffect, useState } from "react";
import type { ClockConfiguration, WidgetViewProps } from "../types/widget.types";

function isClock(configuration: WidgetViewProps["configuration"]): configuration is ClockConfiguration {
  return configuration.kind === "clock";
}

export function ClockWidget({ configuration, isConfiguring, onConfigurationChange }: WidgetViewProps) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  if (!isClock(configuration)) return null;

  const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: configuration.timeFormat === "12h" }).format(now);
  const date = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(now);
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(now);
  const weekdayFormatter = new Intl.DateTimeFormat(undefined, { weekday: "short" });
  const weekdays = Array.from({ length: 7 }, (_, index) => weekdayFormatter.format(new Date(2024, 0, index + 1)));
  const firstWeekday = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const days = Array.from({ length: cellCount }, (_, index) => {
    const day = index - firstWeekday + 1;
    return day < 1 || day > daysInMonth ? null : day;
  });

  return <div className="clock-widget">
    <div className="clock-widget-layout">
      <div className="clock-main">
        <div className="clock-time" aria-live="off">{time}</div>
        <div className="clock-date">{date}</div>
        {isConfiguring && <label className="widget-setting">Time format
          <select value={configuration.timeFormat} onChange={(event) => onConfigurationChange({ ...configuration, timeFormat: event.target.value === "12h" ? "12h" : "24h" })}>
            <option value="12h">12-hour</option><option value="24h">24-hour</option>
          </select>
        </label>}
      </div>
      <aside className="month-calendar" aria-label={`Calendar for ${monthLabel}`}>
        <div className="calendar-heading"><h3>{monthLabel}</h3><span>THIS MONTH</span></div>
        <div className="calendar-grid" role="grid" aria-label={monthLabel}>
          {weekdays.map((weekday, index) => <span className="calendar-weekday" role="columnheader" key={`${weekday}-${index}`}>{weekday}</span>)}
          {days.map((day, index) => day === null
            ? <span className="calendar-day calendar-day-empty" role="gridcell" key={`empty-${index}`} />
            : <span className={`calendar-day${day === now.getDate() ? " calendar-day-today" : ""}`} role="gridcell" aria-current={day === now.getDate() ? "date" : undefined} aria-label={`${monthLabel} ${day}`} key={day}>{day}</span>)}
        </div>
      </aside>
    </div>
  </div>;
}
