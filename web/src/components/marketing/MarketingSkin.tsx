"use client";

import { useEffect } from "react";

/**
 * Marketing skin
 *
 * Locks the document to the dark marketing ground so overscroll does not flash
 * the product's light canvas.
 *
 * @param children - Marketing chrome and pages
 * @returns themed wrapper
 */
export function MarketingSkin({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("mkt-root");
    return () => root.classList.remove("mkt-root");
  }, []);

  return (
    <div className="mkt relative min-h-dvh w-full">
      {children}
    </div>
  );
}
