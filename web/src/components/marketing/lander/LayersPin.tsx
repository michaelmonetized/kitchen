"use client";

import { useRef, useState } from "react";
import { useFinePointer } from "../useFinePointer";
import { useReducedMotion } from "../useReducedMotion";
import { usePinnedProgress } from "./usePinnedProgress";

const LAYERS = [
  {
    n: "01",
    name: "Storage",
    line: "Files are rows. Versions never overwrite.",
    body: "A User, an Org, a Project — all directories in the same tree. A save inserts a Version. Divergence is two rows, not a fight.",
  },
  {
    n: "02",
    name: "Sync",
    line: "The wire is always on. Seconds, not a push.",
    body: "WebSockets carry the insert to every signed-in machine. There is no fetch latest. The other disk is already catching up.",
  },
  {
    n: "03",
    name: "Work",
    line: "$HOME/Projects. Your editor. Your terminal.",
    body: "Personal project at the top. Org project under the org folder. Web is review — tree, diff, blame, history, rollback, ACL.",
  },
  {
    n: "04",
    name: "Collaboration",
    line: "Forks stay. You pick the lines.",
    body: "Solo sync is the default. Two saves without pairing become two versions. Pierre Merge is a human line-pick. Live pair is later.",
  },
] as const;

/**
 * Layers pin
 *
 * Desktop scrubs four layers with scroll. Touch taps a layer. Same copy.
 *
 * @returns architecture stage
 */
export function LayersPin() {
  const fine = useFinePointer();
  const reduced = useReducedMotion();
  const pin = fine && !reduced;
  const { ref, progress } = usePinnedProgress(!pin);
  const [picked, setPicked] = useState(0);
  const startX = useRef<number | null>(null);
  const scrollIndex = Math.min(LAYERS.length - 1, Math.floor(progress * 0.999 * LAYERS.length));
  const index = pin ? scrollIndex : picked;
  const layer = LAYERS[index];

  return (
    <section
      id="four-layers"
      ref={ref}
      className="mkt-pin-layers relative scroll-mt-20"
      onTouchStart={(event) => {
        startX.current = event.changedTouches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        if (pin || startX.current == null) return;
        const x = event.changedTouches[0]?.clientX ?? startX.current;
        const dx = x - startX.current;
        startX.current = null;
        if (Math.abs(dx) < 40) return;
        setPicked((i) => Math.min(LAYERS.length - 1, Math.max(0, i + (dx < 0 ? 1 : -1))));
      }}
    >
      <div className="mkt-pin-stage flex flex-col justify-center px-5 py-24 sm:px-8">
        <div className="mx-auto grid w-full max-w-[1440px] items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="mkt-kicker">03 — Four layers</p>
            <p className="mt-8 font-mono text-[11px] tracking-[0.28em] text-accent">{layer.n}</p>
            <h2 className="mkt-display mt-3 text-[clamp(3.4rem,10vw,8rem)] text-foreground">
              {layer.name}
            </h2>
            <p className="mt-6 max-w-md text-xl italic leading-snug text-foreground/70 sm:text-2xl">
              {layer.line}
            </p>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-muted">{layer.body}</p>
          </div>

          <div className="relative">
            <ol className="space-y-2">
              {LAYERS.map((item, i) => {
                const on = i === index;
                return (
                  <li key={item.name}>
                    <button
                      type="button"
                      data-cursor={item.name}
                      onClick={() => setPicked(i)}
                      className="mkt-layer-card w-full rounded-sm border px-5 py-5 text-left"
                      style={{
                        borderColor: on ? "rgba(232,148,58,0.55)" : "var(--border)",
                        background: on ? "rgba(232,148,58,0.08)" : "rgba(17,14,12,0.7)",
                        opacity: on ? 1 : 0.4,
                        transform: on ? "translateX(0)" : "translateX(12px)",
                      }}
                    >
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="font-serif text-3xl text-foreground sm:text-4xl">{item.name}</span>
                        <span className="font-mono text-[10px] tracking-[0.2em] text-accent">{item.n}</span>
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">{item.line}</p>
                      {i === 1 ? <div className="mkt-wire mt-4 h-px bg-border" /> : null}
                    </button>
                  </li>
                );
              })}
            </ol>
            <div className="mt-6 flex gap-2">
              {LAYERS.map((item, i) => (
                <button
                  key={item.n}
                  type="button"
                  aria-label={item.name}
                  onClick={() => setPicked(i)}
                  className="flex h-8 flex-1 items-center"
                >
                  <span
                    className="h-1 w-full rounded-full"
                    style={{ background: i <= index ? "var(--accent)" : "var(--border)" }}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
