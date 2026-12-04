import { useEffect, useRef, useState } from 'react';

export function useContainerWidth(defaultWidth = 480, minWidth = 260) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(defaultWidth);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    let rafId = 0;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const next = Math.max(minWidth, Math.round(entry.contentRect.width));
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setWidth((prev) => (Math.abs(prev - next) >= 2 ? next : prev));
      });
    });

    ro.observe(el);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [minWidth]);

  return { ref, width };
}
