import { useState } from "react";
import { Icon } from "../common/Icon";
import { hasConfigurationForm, widgetRegistry } from "../../widgets/registry/widgetRegistry";
import type { WidgetConfiguration, WidgetInstance, WidgetSize } from "../../widgets/types/widget.types";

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
        className={`widget-card widget-size-${widget.type === "clock" ? "large" : widget.size}${draggingId === widget.id ? " is-dragging" : ""}`}
        key={widget.id}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => { event.preventDefault(); reorderWidgets(widget.id); }}
      >
        <header className="widget-card-header">
          <div className="widget-heading">
            <span className="widget-type-icon"><Icon name={definition.icon} /></span>
            <div><h2>{definition.displayName}</h2></div>
          </div>
          <div className="widget-actions">
            <button className="icon-button drag-handle" draggable aria-label={`Move ${definition.displayName}`} title="Drag to rearrange" onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", widget.id); setDraggingId(widget.id); }} onDragEnd={() => setDraggingId(null)}>
              <Icon name="grip" />
            </button>
            {widget.type !== "clock" && <select className="size-select" aria-label={`${definition.displayName} size`} value={widget.size} onChange={(event) => updateWidget(widget.id, { size: event.target.value as WidgetSize })}>
              <option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option>
            </select>}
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
