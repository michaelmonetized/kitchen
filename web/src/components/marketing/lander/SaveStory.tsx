"use client";

import { useMemo, useState } from "react";
import { useFinePointer } from "../useFinePointer";
import { useReducedMotion } from "../useReducedMotion";
import { useAutoProgress } from "./useAutoProgress";
import { useInView } from "./useInView";
import { usePinnedProgress } from "./usePinnedProgress";

const SOURCE = `export function greet(name: string) {
  return \`hello \${name}\`
}`;

/**
 * Save story
 *
 * Desktop: scroll is the timeline. Touch: the beat plays when the section
 * is on screen, and Save still jumps to the insert.
 *
 * @returns pinned or autoplay demo
 */
export function SaveStory() {
  const fine = useFinePointer();
  const reduced = useReducedMotion();
  const pin = fine && !reduced;
  const { ref: pinRef, progress: pinned } = usePinnedProgress(!pin);
  const { ref: viewRef, inView } = useInView(0.28);
  const auto = useAutoProgress(!pin && !reduced && inView, 5200);
  const [held, setHeld] = useState<number | null>(null);
  const p = held ?? (reduced ? 1 : pin ? pinned : auto);

  const typed = useMemo(() => {
    const count = Math.floor(smooth(clamp((p - 0.08) / 0.36)) * SOURCE.length);
    return SOURCE.slice(0, count);
  }, [p]);

  const saving = p > 0.48 && p < 0.58;
  const saved = p >= 0.52;
  const versionIn = p >= 0.56;
  const diskLive = p >= 0.7;
  const peer = p >= 0.8;

  return (
    <section
      id="the-save"
      ref={(node) => {
        pinRef.current = node;
        viewRef.current = node;
      }}
      className="mkt-pin-save relative"
    >
      <div className="mkt-pin-stage flex flex-col justify-center px-5 py-24 sm:px-8">
        <div className="mx-auto w-full max-w-[1440px]">
          <div className="flex items-end justify-between gap-6">
            <div>
              <p className="mkt-kicker">02 — The save is the event</p>
              <h2 className="mkt-display mt-4 max-w-3xl text-[clamp(2rem,4.4vw,3.8rem)] leading-[1.05] text-foreground">
                You save. A version row appears. The other machine already has it.
              </h2>
            </div>
            <p className="hidden font-mono text-[10px] tracking-[0.22em] uppercase text-muted md:block">
              {String(Math.round(p * 100)).padStart(3, "0")}%
            </p>
          </div>

          <div className="mt-12 grid gap-5 lg:grid-cols-[1.35fr_0.85fr]">
            <div className="relative overflow-hidden rounded-sm border border-border bg-[#0c0a09]">
              <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#3d3530]" />
                  <span className="h-2 w-2 rounded-full bg-[#3d3530]" />
                  <span className="h-2 w-2 rounded-full bg-[#3d3530]" />
                  <span className="ml-3 font-mono text-[11px] text-muted">index.ts</span>
                </div>
                <button
                  type="button"
                  data-cursor="save"
                  aria-label="Save this file"
                  onClick={() => {
                    setHeld(0.78);
                    window.setTimeout(() => setHeld(null), 2400);
                  }}
                  className={`font-mono text-[10px] tracking-[0.18em] uppercase ${
                    saving || saved ? "text-accent" : "text-muted"
                  }`}
                >
                  {saving ? "Saving" : saved ? "Saved" : "Save"}
                </button>
              </div>
              <pre className="relative min-h-[220px] overflow-hidden p-5 font-mono text-[13px] leading-7 text-foreground/90 sm:min-h-[320px] sm:text-[15px]">
                {typed}
                {p < 0.48 ? <span className="mkt-caret" /> : null}
                {saving ? (
                  <span className="pointer-events-none absolute inset-0 bg-accent/10" />
                ) : null}
              </pre>
              <div className="flex items-center justify-between border-t border-border px-4 py-2 font-mono text-[10px] tracking-[0.16em] uppercase text-muted">
                <span>Your editor · any editor</span>
                <span>{diskLive ? "mirrored 120ms" : "on disk"}</span>
              </div>
            </div>

            <div className="flex flex-col gap-5">
              <div className="flex-1 rounded-sm border border-border bg-surface/80 p-5">
                <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-accent">
                  Sync store · versions
                </p>
                <ul className="mt-4 space-y-2 font-mono text-sm">
                  <Row live={versionIn} n="0004" label={versionIn ? "inserted" : "waiting"} />
                  <Row live={false} n="0003" label="2m ago" />
                  <Row live={false} n="0002" label="1h ago" />
                </ul>
              </div>
              <div className="rounded-sm border border-border bg-surface/80 p-5">
                <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-muted">
                  $HOME/Projects/notes
                </p>
                <p className={`mt-3 font-mono text-sm ${diskLive ? "text-accent" : "text-foreground"}`}>
                  src/index.ts {diskLive ? "● live" : ""}
                </p>
                <p className={`mt-4 text-sm leading-relaxed ${peer ? "text-foreground" : "text-muted"}`}>
                  {peer
                    ? "Laptop already has v.0004. No pull. No push. The wire did it."
                    : "Second machine waits on the wire."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Row({ live, n, label }: { live: boolean; n: string; label: string }) {
  return (
    <li
      className={`flex items-baseline justify-between border-b border-border py-2 ${
        live ? "mkt-ledger-row text-accent" : "text-muted"
      }`}
    >
      <span>v.{n}</span>
      <span className="text-[11px]">{label}</span>
    </li>
  );
}

function clamp(n: number) {
  return Math.min(1, Math.max(0, n));
}

function smooth(n: number) {
  return n * n * (3 - 2 * n);
}
