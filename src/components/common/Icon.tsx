export type IconName = "orbit" | "clock" | "sparkles" | "layout" | "bluetooth" | "volume" | "volume-off" | "settings" | "plus" | "minus" | "close" | "grip" | "edit" | "hide" | "pin" | "layers" | "bolt" | "arrow-up" | "arrow-down" | "exit" | "wifi" | "wifi-off" | "bluetooth-off" | "mic" | "mic-off" | "sun" | "moon" | "snowflake" | "sliders" | "shield";

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === "orbit" && <><path d="M20.341 6.484A10 10 0 0 1 10.266 21.85" /><path d="M3.659 17.516A10 10 0 0 1 13.74 2.152" /><circle cx="12" cy="12" r="3" /><circle cx="19" cy="5" r="2" /><circle cx="5" cy="19" r="2" /></>}
    {name === "clock" && <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}
    {name === "sparkles" && <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1L19 14Z" /></>}
    {name === "layout" && <><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M3 10h18M10 10v10" /></>}
    {name === "bluetooth" && <path d="m7 7 10 10-5 5V2l5 5L7 17" />}
    {name === "volume" && <><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></>}
    {name === "volume-off" && <path d="M11 5 6 9H3v6h3l5 4V5ZM16 9.5l5 5m0-5-5 5" />}
    {name === "settings" && <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1a1.8 1.8 0 1 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3 .9v.2a1.8 1.8 0 1 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.9l-.1.1a1.8 1.8 0 1 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-.9-3h-.2a1.8 1.8 0 1 1 0-3.6h.2a1.8 1.8 0 0 0 .9-3l-.1-.1a1.8 1.8 0 1 1 2.5-2.5l.1.1a1.8 1.8 0 0 0 3-.9v-.2a1.8 1.8 0 1 1 3.6 0v.2a1.8 1.8 0 0 0 3 .9l.1-.1a1.8 1.8 0 1 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 .9 3h.2a1.8 1.8 0 1 1 0 3.6h-.2a1.8 1.8 0 0 0-.9 3Z" /></>}
    {name === "plus" && <><path d="M12 5v14M5 12h14" /></>}
    {name === "minus" && <path d="M5 12h14" />}
    {name === "close" && <><path d="m18 6-12 12M6 6l12 12" /></>}
    {name === "grip" && <><circle cx="9" cy="5" r="1" /><circle cx="15" cy="5" r="1" /><circle cx="9" cy="12" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="9" cy="19" r="1" /><circle cx="15" cy="19" r="1" /></>}
    {name === "edit" && <><path d="m15 5 4 4M4 20l4-.8L19 8a2.8 2.8 0 0 0-4-4L4 15l-.8 5Z" /></>}
    {name === "hide" && <path d="M5 4h14M12 20V9M7 14l5-5 5 5" />}
    {name === "layers" && <path d="m12 3 9 4.5-9 4.5-9-4.5L12 3ZM3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5" />}
    {name === "bolt" && <path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z" />}
    {name === "arrow-up" && <path d="M12 19V5M6 11l6-6 6 6" />}
    {name === "arrow-down" && <path d="M12 5v14M6 13l6 6 6-6" />}
    {name === "exit" && <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9" />}
    {name === "wifi" && <path d="M2.5 9.5a14 14 0 0 1 19 0M5.8 13a9.2 9.2 0 0 1 12.4 0M9 16.4a4.5 4.5 0 0 1 6 0M12 19.8h.01" />}
    {name === "wifi-off" && <path d="M2.5 9.5a14 14 0 0 1 5-3M11 5.9a14 14 0 0 1 10.5 3.6M5.8 13a9.2 9.2 0 0 1 4-2.2M15 11.2a9.2 9.2 0 0 1 3.2 1.8M9 16.4a4.5 4.5 0 0 1 6 0M12 19.8h.01M4 4l16 16" />}
    {name === "bluetooth-off" && <path d="m7 17 5-5v10l3.5-3.5M12 8V2l5 5-2.8 2.8M4 4l16 16" />}
    {name === "mic" && <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></>}
    {name === "mic-off" && <path d="M9 9v2a3 3 0 0 0 4.6 2.5M15 10.5V6a3 3 0 0 0-5.8-1M5.5 11.5a6.5 6.5 0 0 0 10.3 5.3M18.5 11.5a6.5 6.5 0 0 1-.6 2.7M12 18v3M4 4l16 16" />}
    {name === "sun" && <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>}
    {name === "moon" && <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />}
    {name === "snowflake" && <path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />}
    {name === "sliders" && <><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.5" /><circle cx="8" cy="17" r="2.5" /></>}
    {name === "shield" && <path d="M12 3 5 5.8v5.4c0 4.4 2.9 8 7 9.8 4.1-1.8 7-5.4 7-9.8V5.8L12 3ZM9 12l2.2 2.2L15 10.4" />}
    {name === "pin" && <path d="M12 17v5M8 3h8M9 3v7.5L5.5 14v3h13v-3L15 10.5V3" />}
  </svg>;
}
