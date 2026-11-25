"use client";

import { useEffect, useState } from "react";

/**
 * Auto progress
 *
 * Plays 0→1 over `ms` while `active` is true. Restarts when active flips on.
 *
 * @param active - Run the timeline
 * @param ms - Duration in milliseconds
 * @returns progress 0–1
 */
export function useAutoProgress(active: boolean, ms = 4800) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!active) {
      setProgress(0);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      setProgress(t);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, ms]);

  return progress;
}
