export type IconName = "orbit" | "clock" | "sparkles" | "layout" | "bluetooth" | "volume" | "volume-off" | "settings" | "plus" | "minus" | "close" | "grip" | "edit" | "hide" | "pin" | "layers" | "bolt" | "arrow-up" | "arrow-down";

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
    {name === "pin" && <path d="M12 17v5M8 3h8M9 3v7.5L5.5 14v3h13v-3L15 10.5V3" />}
  </svg>;
}
