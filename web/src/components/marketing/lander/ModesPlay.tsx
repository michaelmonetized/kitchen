"use client";

import { useState } from "react";

const MODES = [
  {
    n: "01",
    name: "Solo",
    when: "You, saving normally",
    flow: "Save → version insert → mirror on the other machine",
    line: "The daily loop. Open the file. Change it. Save. History already exists. The laptop already has it.",
  },
  {
    n: "02",
    name: "Async",
    when: "Two people save without pairing",
    flow: "Two version heads → fork → Pierre Merge",
    line: "Both versions stay. Nobody loses work. Merge is a line-pick, not a three-way guess and a conflict marker.",
  },
  {
    n: "03",
    name: "Pair",
    when: "Later — live on one file",
    flow: "Collab agent → relay → checkpoint → version",
    line: "Same file, two editors, no Kitchen plugin required. Voice stays on Discord. A checkpoint inserts one version. Not v0.",
  },
] as const;

/**
 * Modes play
 *
 * Three columns that expand toward the pointer. Pair is honest: later.
 *
 * @returns interactive modes
 */
export function ModesPlay() {
  const [active, setActive] = useState(0);

  return (
    <section id="three-modes" className="scroll-mt-20 border-t border-border px-5 py-24 sm:px-8 sm:py-32">
      <div className="mx-auto max-w-[1440px]">
        <p className="mkt-kicker">04 — Three modes</p>
        <h2 className="mkt-display mt-4 max-w-3xl text-[clamp(2.2rem,5vw,4.4rem)] text-foreground">
          Not one workflow. Three, depending on what you are actually doing.
        </h2>

        <div className="mt-14 flex flex-col gap-3 lg:min-h-[32rem] lg:flex-row">
          {MODES.map((mode, i) => {
            const on = i === active;
            return (
              <button
                key={mode.name}
                type="button"
                data-cursor={mode.name}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onClick={() => setActive(i)}
                className="mkt-mode flex flex-col items-start rounded-sm border px-6 py-7 text-left lg:min-h-[32rem]"
                style={{
                  flex: on ? 1.8 : 1,
                  borderColor: on ? "rgba(232,148,58,0.55)" : "var(--border)",
                  background: on ? "rgba(232,148,58,0.07)" : "transparent",
                }}
              >
                <span className="font-mono text-[10px] tracking-[0.22em] text-accent">{mode.n}</span>
                <span className="mkt-display mt-3 text-5xl text-foreground sm:text-6xl">{mode.name}</span>
                <span className="mt-3 text-sm text-muted">{mode.when}</span>
                <span className="mt-auto pt-8 font-mono text-[11px] leading-relaxed text-muted-foreground">
                  {mode.flow}
                </span>
                <span
                  className="mt-4 max-w-sm text-sm leading-relaxed text-foreground/80 transition-opacity duration-500"
                  style={{ opacity: on ? 1 : 0.35 }}
                >
                  {mode.line}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
