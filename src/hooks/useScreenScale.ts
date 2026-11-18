import { useLayoutEffect, useState } from 'react';
import type { RefObject } from 'react';

export function useScreenScale(ref: RefObject<HTMLElement | null>, logicalWidth: number, layoutKey: string) {
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setScale(Number.parseFloat(getComputedStyle(element).width) / logicalWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, logicalWidth, layoutKey]);
  return scale;
}
