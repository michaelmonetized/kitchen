"use client";

import { useEffect, useState } from "react";

/**
 * Scroll meter
 *
 * Ember progress bar plus a version number that climbs with the page.
 *
 * @returns fixed meter
 */
export function ScrollMeter() {
  const [p, setP] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setP(max > 0 ? window.scrollY / max : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const version = String(Math.min(99, Math.floor(p * 47) + 1)).padStart(4, "0");

  return (
    <>
      <div
        className="pointer-events-none fixed top-0 left-0 z-[85] h-[1.5px] bg-accent"
        style={{ width: `${Math.round(p * 100)}%` }}
        aria-hidden
      />
      <p className="pointer-events-none fixed bottom-6 right-6 z-40 hidden font-mono text-[10px] tracking-[0.22em] text-accent md:block" aria-hidden>
        v.{version}
      </p>
    </>
  );
}
