"use client";

import { useEffect, useRef, useState } from "react";

/**
 * In view
 *
 * True while the node intersects the viewport.
 *
 * @param amount - Intersection ratio to count as visible
 * @returns ref and visibility flag
 */
export function useInView(amount = 0.35) {
  const ref = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting && entry.intersectionRatio >= amount),
      { threshold: [0, amount, 1] },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [amount]);

  return { ref, inView };
}
