const ITEMS = ["Save", "Insert", "Sync", "Mirror", "Merge", "Version", "Live"] as const;

/**
 * Ticker
 *
 * Quiet loop of the model’s verbs.
 *
 * @returns marquee divider
 */
export function Ticker() {
  const row = (
    <div className="flex items-center gap-10 px-8">
      {ITEMS.map((item) => (
        <span key={item} className="flex items-center gap-10">
          <span className="font-mono text-[11px] tracking-[0.32em] uppercase text-muted">{item}</span>
          <span className="h-1 w-1 rounded-full bg-accent/70" />
        </span>
      ))}
    </div>
  );

  return (
    <div className="overflow-hidden border-y border-border py-4" aria-hidden>
      <div className="mkt-marquee-track">
        {row}
        {row}
        {row}
        {row}
      </div>
    </div>
  );
}
