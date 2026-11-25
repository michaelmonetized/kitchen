"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Magnetic } from "../Magnetic";
import { SyncField } from "./SyncField";

type Version = {
  id: number;
  n: number;
  at: number;
};

function rel(at: number, now: number) {
  const s = Math.max(0, Math.floor((now - at) / 1000));
  if (s < 1) return "now";
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m`;
}

/**
 * Hero
 *
 * Split lockup + living version ledger. Press S or click to insert.
 *
 * @returns first viewport
 */
export function Hero() {
  const [versions, setVersions] = useState<Version[]>(() => {
    const now = Date.now();
    return [
      { id: 3, n: 3, at: now - 12000 },
      { id: 2, n: 2, at: now - 8000 },
      { id: 1, n: 1, at: now - 3000 },
    ];
  });
  const [now, setNow] = useState(() => Date.now());
  const [flash, setFlash] = useState(false);
  const next = useRef(4);
  const inView = useRef(true);
  const root = useRef<HTMLElement>(null);

  const insert = useCallback(() => {
    const n = next.current;
    next.current += 1;
    setFlash(true);
    window.setTimeout(() => setFlash(false), 280);
    setVersions((prev) => [{ id: n, n, at: Date.now() }, ...prev].slice(0, 6));
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (inView.current && !document.hidden) insert();
    }, 3800);
    return () => window.clearInterval(id);
  }, [insert]);

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        inView.current = entry.isIntersecting;
      },
      { threshold: 0.35 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!inView.current) return;
      if (event.key !== "s" && event.key !== "S") return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      event.preventDefault();
      insert();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [insert]);

  const latest = versions[0];

  return (
    <section ref={root} className="relative isolate min-h-dvh overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(232,148,58,0.16),transparent_55%),radial-gradient(ellipse_at_90%_80%,rgba(232,148,58,0.07),transparent_50%)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "linear-gradient(rgba(243,234,216,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(243,234,216,0.04) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          maskImage: "radial-gradient(ellipse at 60% 40%, black 10%, transparent 72%)",
        }}
      />
      <SyncField />

      <div className="relative mx-auto flex min-h-dvh max-w-[1440px] flex-col justify-between px-5 pb-8 pt-28 sm:px-8 lg:pt-32">
        <div className="flex items-end justify-between gap-6">
          <p className="mkt-kicker">01 — Codename</p>
          <p className="hidden font-mono text-[10px] tracking-[0.22em] uppercase text-muted sm:block">
            Press S to insert
          </p>
        </div>

        <div className="grid items-center gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,380px)] lg:grid-rows-[1fr_auto] lg:gap-x-12 lg:gap-y-8">
          <h1 className="mkt-display text-[clamp(2.6rem,6.4vw,6.6rem)] text-foreground lg:row-start-1">
            <span className="mkt-line">
              <span>Your projects</span>
            </span>
            <span className="mkt-line">
              <span style={{ animationDelay: "0.08s" }}>live in the cloud.</span>
            </span>
            <span className="mkt-line mt-5 italic text-foreground/55 sm:mt-7">
              <span style={{ animationDelay: "0.18s" }}>Your editor</span>
            </span>
            <span className="mkt-line italic text-foreground/55">
              <span style={{ animationDelay: "0.26s" }}>sees them on disk.</span>
            </span>
          </h1>

          <div className="lg:row-start-2">
            <p className="max-w-md text-sm leading-relaxed text-muted sm:text-base">
              The save inserts a version. The folder at{" "}
              <span className="font-mono text-foreground">$HOME/Projects</span> is a view. History
              is already there. Web is tree, diff, blame — you write in your editor.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Magnetic>
                <Link href="/sign-up" className="mkt-btn mkt-btn-fill" data-cursor="join">
                  <span>Open the beta</span>
                </Link>
              </Magnetic>
              <Link href="/docs" className="mkt-btn mkt-btn-ghost" data-cursor="read">
                Read the model
              </Link>
            </div>
          </div>

          <button
            type="button"
            onClick={insert}
            data-cursor="insert"
            className="relative w-full text-left lg:col-start-2 lg:row-span-2 lg:row-start-1"
            aria-label="Insert a version"
          >
            <div
              className={`overflow-hidden rounded-sm border border-border bg-surface/70 p-5 backdrop-blur-sm transition-[box-shadow] duration-300 ${
                flash ? "shadow-[0_0_0_1px_rgba(232,148,58,0.6),0_0_40px_rgba(232,148,58,0.18)]" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-accent">Cloud · versions</p>
                <span className="h-1.5 w-1.5 rounded-full bg-accent" style={{ animation: "mkt-pulse 2.2s ease-in-out infinite" }} />
              </div>
              <ul className="mt-4 space-y-2">
                {versions.map((v, i) => (
                  <li
                    key={v.id}
                    className={`mkt-ledger-row items-baseline justify-between border-b border-border py-2 font-mono text-sm ${
                      i > 2 ? "hidden sm:flex" : "flex"
                    }`}
                    style={{ animationDelay: `${i * 40}ms` }}
                  >
                    <span className={i === 0 ? "text-accent" : "text-foreground"}>
                      v.{String(v.n).padStart(4, "0")}
                    </span>
                    <span className="text-[11px] text-muted">{rel(v.at, now)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 border-t border-border pt-4">
                <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-muted">Disk · mirror</p>
                <p className="mt-2 font-mono text-xs text-muted-foreground">$HOME/Projects/notes</p>
                <p className="mt-1 flex items-center gap-2 font-mono text-sm text-foreground">
                  src/index.ts
                  <span className="text-[10px] tracking-[0.18em] uppercase text-accent">
                    · v.{String(latest?.n ?? 1).padStart(4, "0")}
                  </span>
                </p>
              </div>
            </div>
          </button>
        </div>
      </div>
    </section>
  );
}
