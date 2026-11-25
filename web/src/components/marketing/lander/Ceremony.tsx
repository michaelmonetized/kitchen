"use client";

import { useEffect, useRef, useState } from "react";

const DEAD = [
  "git add .",
  'git commit -m "wip"',
  "git push origin main",
  "git pull --rebase",
  "git checkout -b fix",
] as const;

/**
 * Ceremony
 *
 * The daily git loop, struck. History stays. The ritual does not.
 *
 * @returns ceremony section
 */
export function Ceremony() {
  const root = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setOn(true);
      },
      { threshold: 0.35 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={root} className="border-t border-border px-5 py-24 sm:px-8 sm:py-32">
      <div className="mx-auto max-w-[1440px]">
        <p className="mkt-kicker">05 — The ceremony you skip</p>
        <h2 className="mkt-display mt-4 max-w-3xl text-[clamp(2.2rem,5vw,4.4rem)] text-foreground">
          Git is fine for release trains. This is the daily loop.
        </h2>
        <p className="mt-5 max-w-xl text-muted">
          History stays. Merge stays. Add, commit, push, pull, rebase — those are the part you
          stop doing, because the Sync Store is already the truth.
        </p>

        <ul className="mt-16 space-y-3">
          {DEAD.map((cmd, i) => (
            <li
              key={cmd}
              className={`mkt-strike font-mono text-[clamp(1.35rem,4.2vw,3.4rem)] tracking-tight text-foreground/80 ${
                on ? "is-dead" : ""
              }`}
              style={{ animationDelay: `${i * 90}ms` }}
            >
              {cmd}
            </li>
          ))}
        </ul>

        <p
          className="mkt-display mt-12 text-[clamp(3rem,8vw,7rem)] italic text-accent"
          style={{
            opacity: on ? 1 : 0.2,
            transform: on ? "translateY(0)" : "translateY(20px)",
            transition: "opacity 0.8s cubic-bezier(0.16, 1, 0.3, 1) 0.7s, transform 0.8s cubic-bezier(0.16, 1, 0.3, 1) 0.7s",
          }}
        >
          save
        </p>
      </div>
    </section>
  );
}
