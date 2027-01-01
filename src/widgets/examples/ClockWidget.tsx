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

  const timeFormatter = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: configuration.timeFormat === "12h" });
  const parts = timeFormatter.formatToParts(now);
  const partIndex = (type: Intl.DateTimeFormatPartTypes) => parts.findIndex((part) => part.type === type);
  // Hours and minutes with the locale's own separator; seconds and AM/PM are shown smaller beside them.
  const hoursAndMinutes = parts.slice(partIndex("hour"), partIndex("minute") + 1).map((part) => part.value).join("");
  const seconds = parts[partIndex("second")]?.value;
  const dayPeriod = parts[partIndex("dayPeriod")]?.value;
  const date = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(now);
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(now);
  const weekdayFormatter = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });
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
        <div className="clock-time" role="timer" aria-live="off" aria-label={timeFormatter.format(now)}>
          <span>{hoursAndMinutes}</span>
          <span className="clock-aside">{dayPeriod && <span>{dayPeriod}</span>}<span>{seconds}</span></span>
        </div>
        <div className="clock-date">{date}</div>
        {isConfiguring && <div className="segmented-control clock-format" role="group" aria-label="Time format">
          {(["24h", "12h"] as const).map((timeFormat) => <button key={timeFormat} className={configuration.timeFormat === timeFormat ? "selected" : ""} aria-pressed={configuration.timeFormat === timeFormat} onClick={() => onConfigurationChange({ ...configuration, timeFormat })}>{timeFormat === "24h" ? "24-hour" : "12-hour"}</button>)}
        </div>}
      </div>
      <aside className="month-calendar" aria-label={`Calendar for ${monthLabel}`}>
        <h3>{monthLabel}</h3>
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
