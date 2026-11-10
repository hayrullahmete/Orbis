import type { WelcomeConfiguration, WidgetViewProps } from "../types/widget.types";

function isWelcome(configuration: WidgetViewProps["configuration"]): configuration is WelcomeConfiguration {
  return configuration.kind === "welcome";
}

export function WelcomeWidget({ configuration, isConfiguring, onConfigurationChange }: WidgetViewProps) {
  if (!isWelcome(configuration)) return null;
  return <div className="welcome-widget">
    {isConfiguring ? <div className="widget-form">
      <label className="widget-setting">Title<input value={configuration.title} maxLength={64} onChange={(event) => onConfigurationChange({ ...configuration, title: event.target.value })} /></label>
      <label className="widget-setting">Subtitle<textarea value={configuration.subtitle} maxLength={180} rows={3} onChange={(event) => onConfigurationChange({ ...configuration, subtitle: event.target.value })} /></label>
    </div> : <><h3>{configuration.title}</h3><p>{configuration.subtitle}</p><span className="welcome-widget-mark">Today is yours to shape.</span></>}
  </div>;
}
