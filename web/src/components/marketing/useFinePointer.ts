"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia("(pointer: fine) and (hover: hover)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/**
 * Fine pointer
 *
 * True on mouse/trackpad. False on touch. Reads the media query on the
 * first client render so iOS does not wait a frame to get the compact layout.
 *
 * @returns whether the primary pointer is fine
 */
export function useFinePointer() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia("(pointer: fine) and (hover: hover)").matches,
    () => true,
  );
}
