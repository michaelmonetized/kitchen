"use client";

import { useEffect, useRef, useState } from "react";
import { useFinePointer } from "./useFinePointer";
import { useReducedMotion } from "./useReducedMotion";

/**
 * Custom cursor
 *
 * Ember ring + lagging label. Reads data-cursor from the hovered node.
 *
 * @returns overlay cursor, or null on touch / reduced motion
 */
export function CustomCursor() {
  const fine = useFinePointer();
  const reduced = useReducedMotion();
  const ring = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const labelEl = useRef<HTMLDivElement>(null);
  const pos = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const [label, setLabel] = useState("");
  const [hot, setHot] = useState(false);

  useEffect(() => {
    if (!fine || reduced) return;
    const root = document.querySelector(".mkt");
    root?.classList.add("mkt-cursor");

    const onMove = (event: PointerEvent) => {
      pos.current.tx = event.clientX;
      pos.current.ty = event.clientY;
      const node = (event.target as HTMLElement | null)?.closest(
        "a, button, [data-cursor], [role='button']",
      );
      if (node) {
        const custom = (node as HTMLElement).dataset.cursor;
        setLabel(custom || "open");
        setHot(true);
      } else {
        setLabel("");
        setHot(false);
      }
    };

    let frame = 0;
    const tick = () => {
      pos.current.x += (pos.current.tx - pos.current.x) * 0.18;
      pos.current.y += (pos.current.ty - pos.current.y) * 0.18;
      const { x, y, tx, ty } = pos.current;
      if (ring.current) ring.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (dot.current) dot.current.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      if (labelEl.current) labelEl.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      root?.classList.remove("mkt-cursor");
    };
  }, [fine, reduced]);

  if (!fine || reduced) return null;

  return (
    <>
      <div ref={ring} className={`mkt-cursor-ring${hot ? " is-hot" : ""}`} aria-hidden />
      <div ref={dot} className="mkt-cursor-dot" aria-hidden />
      <div
        ref={labelEl}
        className={`mkt-cursor-label${hot ? " is-hot" : ""}`}
        aria-hidden
      >
        {label}
      </div>
    </>
  );
}
