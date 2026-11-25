"use client";

import { useEffect, useState } from "react";

/**
 * Reduced motion
 *
 * Subscribes to prefers-reduced-motion so cinematic motion can stand down.
 *
 * @returns true when the user asked for less motion
 */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  return reduced;
}
