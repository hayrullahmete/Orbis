import { useState } from "react";
import { Icon } from "../common/Icon";
import { hasConfigurationForm, widgetRegistry } from "../../widgets/registry/widgetRegistry";
import type { WidgetConfiguration, WidgetInstance, WidgetSize } from "../../widgets/types/widget.types";

const sizes: { id: WidgetSize; label: string; short: string }[] = [
  { id: "small", label: "Small", short: "S" },
  { id: "medium", label: "Medium", short: "M" },
  { id: "large", label: "Large", short: "L" },
];

type Props = {
  widgets: WidgetInstance[];
  columns: number;
  onChange: (widgets: WidgetInstance[]) => void;
  onRemove: (id: string) => void;
};

export function DashboardGrid({ widgets, columns, onChange, onRemove }: Props) {
  const [configuringId, setConfiguringId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const visibleWidgets = widgets.filter((widget) => widget.visible);

  function updateWidget(id: string, update: Partial<WidgetInstance>) {
    onChange(widgets.map((widget) => widget.id === id ? { ...widget, ...update } : widget));
  }

  function reorderWidgets(targetId: string) {
    if (!draggingId || draggingId === targetId) return;
    const reordered = [...widgets];
    const from = reordered.findIndex((widget) => widget.id === draggingId);
    const to = reordered.findIndex((widget) => widget.id === targetId);
    if (from < 0 || to < 0) return;
    const [moved] = reordered.splice(from, 1);
    reordered.splice(to, 0, moved);
    onChange(reordered);
    setDraggingId(null);
  }

  return <section className="dashboard-grid" data-columns={columns} style={{ "--dashboard-columns": columns } as React.CSSProperties} aria-label="Dashboard widgets">
    {visibleWidgets.map((widget) => {
      const definition = widgetRegistry[widget.type];
      const Widget = definition.Component;
      return <article
        className={`widget-card widget-size-${widget.type === "clock" ? "large" : widget.size}${draggingId === widget.id ? " is-dragging" : ""}${configuringId === widget.id ? " is-configuring" : ""}`}
        data-widget={widget.type}
        key={widget.id}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => { event.preventDefault(); reorderWidgets(widget.id); }}
      >
        <header className="widget-card-header">
          <Icon name={definition.icon} />
          <h2>{definition.displayName}</h2>
          <div className="widget-actions">
            <button className="icon-button drag-handle" draggable aria-label={`Move ${definition.displayName}`} title="Drag to rearrange" onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", widget.id); setDraggingId(widget.id); }} onDragEnd={() => setDraggingId(null)}>
              <Icon name="grip" />
            </button>
            {widget.type !== "clock" && <div className="size-options" role="group" aria-label={`${definition.displayName} size`}>
              {sizes.map((size) => <button key={size.id} className={widget.size === size.id ? "selected" : ""} aria-pressed={widget.size === size.id} aria-label={size.label} title={size.label} onClick={() => updateWidget(widget.id, { size: size.id })}>{size.short}</button>)}
            </div>}
            {hasConfigurationForm(widget.type) && <button className={`icon-button${configuringId === widget.id ? " is-active" : ""}`} aria-label={`Configure ${definition.displayName}`} title="Configure" onClick={() => setConfiguringId(configuringId === widget.id ? null : widget.id)}><Icon name="edit" /></button>}
            <button className="icon-button" aria-label={`Remove ${definition.displayName}`} title="Remove widget" onClick={() => onRemove(widget.id)}><Icon name="close" /></button>
          </div>
        </header>
        <div className="widget-content">
          <Widget
            configuration={widget.configuration}
            isConfiguring={configuringId === widget.id}
            onConfigurationChange={(configuration: WidgetConfiguration) => updateWidget(widget.id, { configuration })}
          />
        </div>
      </article>;
    })}
  </section>;
}
