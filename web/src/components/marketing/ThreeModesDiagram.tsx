const MODES = [
  {
    n: "01",
    title: "Solo live sync",
    when: "You alone, saving normally",
    flow: "Save → version insert → mirror on other devices",
  },
  {
    n: "02",
    title: "Async concurrent",
    when: "Two people save without pairing",
    flow: "Two version heads → fork → Pierre Merge",
  },
  {
    n: "03",
    title: "Live collab",
    when: "Pair programming — later",
    flow: "Collab agent + relay → checkpoint → version",
  },
] as const;

/**
 * Three modes diagram
 *
 * Solo, async, pair — the same model, three tempos.
 *
 * @returns mode cards
 */
export function ThreeModesDiagram() {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {MODES.map((mode) => (
        <div key={mode.title} className="rounded-sm border border-border bg-surface/60 p-5">
          <p className="font-mono text-[10px] tracking-[0.22em] text-accent">{mode.n}</p>
          <h3 className="mt-3 font-serif text-2xl text-foreground">{mode.title}</h3>
          <p className="mt-2 text-sm text-muted">{mode.when}</p>
          <p className="mt-4 font-mono text-[11px] leading-relaxed text-muted-foreground">{mode.flow}</p>
        </div>
      ))}
    </div>
  );
}
