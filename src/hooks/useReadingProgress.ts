import { useCallback, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';

type Position = { element: HTMLElement; top: number; maximum: number; progress: number };

/** Keep the same reading progress when mobile focus uses a more legible type size. */
export function useReadingProgress(host: RefObject<HTMLElement | null>, view: string) {
  const positions = useRef<Position[]>([]);
  const capture = useCallback(() => {
    positions.current = [...(host.current?.querySelectorAll<HTMLElement>('.finder-window-content, [data-reading-pane]') ?? [])]
      .filter(element => !element.closest('[hidden]'))
      .map(element => {
        const maximum = Math.max(0, element.scrollHeight - element.clientHeight);
        return { element, top: element.scrollTop, maximum, progress: maximum ? element.scrollTop / maximum : 0 };
      });
  }, [host]);
  useLayoutEffect(() => {
    let second = 0;
    // ResizeObserver updates the logical font size first; restore after that reflow.
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        for (const saved of positions.current) {
          if (!saved.element.isConnected) continue;
          const maximum = Math.max(0, saved.element.scrollHeight - saved.element.clientHeight);
          saved.element.scrollTop = Math.abs(maximum - saved.maximum) < 1 ? saved.top : saved.progress * maximum;
        }
      });
    });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, [view]);
  return capture;
}
