import { useEffect, useRef, useState } from 'react';

export function useContainerWidth(defaultWidth = 480, minWidth = 260) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(defaultWidth);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const next = Math.max(minWidth, Math.round(entry.contentRect.width));
      setWidth(next);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [minWidth]);

  return { ref, width };
}
