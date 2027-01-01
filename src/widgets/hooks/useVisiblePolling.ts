import { useEffect, type RefObject } from "react";

/**
 * Calls `refresh` when the element comes on screen and then at an interval until it leaves.
 * Dock widgets stay mounted while hidden, so a plain interval would keep asking Windows for nothing.
 */
export function useVisiblePolling(element: RefObject<HTMLElement | null>, refresh: () => void, intervalMs: number) {
  useEffect(() => {
    if (!element.current) return;
    let timer: number | undefined;
    const observer = new IntersectionObserver((entries) => {
      window.clearInterval(timer);
      if (!entries[entries.length - 1].isIntersecting) return;
      refresh();
      timer = window.setInterval(refresh, intervalMs);
    });
    observer.observe(element.current);
    return () => { observer.disconnect(); window.clearInterval(timer); };
  }, [element, refresh, intervalMs]);
}
