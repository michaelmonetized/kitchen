"use client";

import { useRef } from "react";
import { useReducedMotion } from "./useReducedMotion";
import { useFinePointer } from "./useFinePointer";

/**
 * Magnetic
 *
 * Pulls a control toward the pointer. Disabled on touch and reduced motion.
 *
 * @param children - The control to attract
 * @param className - Optional wrapper classes
 * @param strength - How far the control leans, 0–1
 * @returns wrapper that translates its child
 */
export function Magnetic({
  children,
  className,
  strength = 0.28,
}: {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const fine = useFinePointer();

  return (
    <div
      ref={ref}
      className={className}
      onMouseMove={(event) => {
        if (reduced || !fine || !ref.current) return;
        const rect = ref.current.getBoundingClientRect();
        const x = event.clientX - rect.left - rect.width / 2;
        const y = event.clientY - rect.top - rect.height / 2;
        ref.current.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
      }}
      onMouseLeave={() => {
        if (!ref.current) return;
        ref.current.style.transform = "translate(0, 0)";
      }}
      style={{ transition: "transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)" }}
    >
      {children}
    </div>
  );
}
