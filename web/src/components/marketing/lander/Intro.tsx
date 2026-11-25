"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const KEY = "kitchen.intro";

function readSeen() {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return true;
  }
}

function writeSeen() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    /* Safari private / blocked storage — ignore */
  }
}

function skipIntro() {
  if (readSeen()) return true;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  if (window.matchMedia("(hover: none)").matches) return true;
  if (window.matchMedia("(pointer: coarse)").matches) return true;
  return false;
}

/**
 * Intro
 *
 * Desktop-only insert beat. Never rendered on the server. Touch, reduced
 * motion, and storage failures skip straight to the page. Tap dismisses.
 *
 * @returns overlay, or null
 */
export function Intro() {
  const [n, setN] = useState(0);
  const [phase, setPhase] = useState<"off" | "play" | "out">("off");
  const finished = useRef(false);

  const dismiss = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    writeSeen();
    setPhase("off");
  }, []);

  useEffect(() => {
    if (skipIntro()) {
      writeSeen();
      return;
    }

    setPhase("play");
    const tick = window.setTimeout(() => setN(1), 280);
    const out = window.setTimeout(() => setPhase("out"), 900);
    const end = window.setTimeout(dismiss, 1400);

    return () => {
      window.clearTimeout(tick);
      window.clearTimeout(out);
      window.clearTimeout(end);
    };
  }, [dismiss]);

  if (phase === "off") return null;

  return (
    <button
      type="button"
      className="fixed inset-0 z-[100] flex cursor-none items-center justify-center bg-[#070605]"
      style={
        phase === "out"
          ? { opacity: 0, transition: "opacity 0.45s ease" }
          : undefined
      }
      onClick={dismiss}
      aria-label="Skip intro"
    >
      <div className="text-center">
        <p className="mkt-kicker">Inserting</p>
        <p className="mt-4 font-mono text-5xl tracking-[0.2em] text-foreground sm:text-7xl">
          v.{String(n).padStart(4, "0")}
        </p>
        <div className="mx-auto mt-8 h-px w-40 overflow-hidden bg-border">
          <div
            className="h-full w-full origin-left bg-accent"
            style={{ animation: "mkt-strike 1.1s cubic-bezier(0.16, 1, 0.3, 1) forwards" }}
          />
        </div>
        <p className="mt-8 font-mono text-[10px] tracking-[0.22em] uppercase text-muted">
          Click to skip
        </p>
      </div>
    </button>
  );
}
