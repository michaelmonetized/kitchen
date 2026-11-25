"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Pinned progress
 *
 * 0–1 while a tall section is pinning its inner viewport. Reads layout on
 * animation frames while visible so iOS momentum scroll still scrubs.
 *
 * @param disabled - Skip listening (reduced motion or touch autoplay)
 * @returns ref for the tall section, and progress
 */
export function usePinnedProgress(disabled = false) {
  const ref = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (disabled) return;
    const node = ref.current;
    if (!node) return;

    let frame = 0;
    let watching = false;

    const read = () => {
      const rect = node.getBoundingClientRect();
      const vh = window.visualViewport?.height ?? window.innerHeight;
      const range = node.offsetHeight - vh;
      if (range <= 0) {
        setProgress(1);
        return;
      }
      setProgress(Math.min(1, Math.max(0, -rect.top / range)));
    };

    const loop = () => {
      read();
      if (watching) frame = requestAnimationFrame(loop);
    };

    const start = () => {
      if (watching) return;
      watching = true;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(loop);
    };

    const stop = () => {
      watching = false;
      cancelAnimationFrame(frame);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) start();
        else stop();
      },
      { root: null, threshold: [0, 0.01] },
    );
    io.observe(node);

    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    window.visualViewport?.addEventListener("scroll", read);
    window.visualViewport?.addEventListener("resize", read);
    document.addEventListener("touchmove", read, { passive: true });
    read();

    return () => {
      stop();
      io.disconnect();
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
      window.visualViewport?.removeEventListener("scroll", read);
      window.visualViewport?.removeEventListener("resize", read);
      document.removeEventListener("touchmove", read);
    };
  }, [disabled]);

  return { ref, progress };
}
