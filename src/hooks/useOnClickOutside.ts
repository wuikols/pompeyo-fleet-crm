import { useEffect, type RefObject } from "react";

/**
 * Fires `handler` whenever a mousedown/touchstart event occurs
 * outside the element referenced by `ref`.
 * Pass `enabled = false` to pause the listener without removing the hook.
 */
export function useOnClickOutside<T extends HTMLElement = HTMLElement>(
  ref: RefObject<T | null>,
  handler: () => void,
  enabled = true,
): void {
  useEffect(() => {
    if (!enabled) return;

    const onEvent = (e: MouseEvent | TouchEvent) => {
      if (!ref.current || ref.current.contains(e.target as Node)) return;
      handler();
    };

    // Capture phase so the listener fires before any React synthetic event
    document.addEventListener("mousedown", onEvent, true);
    document.addEventListener("touchstart", onEvent, true);

    return () => {
      document.removeEventListener("mousedown", onEvent, true);
      document.removeEventListener("touchstart", onEvent, true);
    };
  }, [ref, handler, enabled]);
}
