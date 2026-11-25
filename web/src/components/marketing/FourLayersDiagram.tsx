const STEPS = [
  { name: "Sync Store", layer: "Storage" },
  { name: "WebSockets", layer: "Sync" },
  { name: "Mirror", layer: "Work" },
  { name: "Any editor", layer: "nvim · VS Code · Zed" },
] as const;

const NOTES = [
  { title: "Files = rows", body: "Versions = append-only history" },
  { title: "Live push in seconds", body: "No commit / push / pull" },
  { title: "$HOME/Projects mirror", body: "Your editor, your terminal" },
] as const;

/**
 * Four layers diagram
 *
 * Storage → Sync → Work → Editor, with collaboration sitting under the wire.
 *
 * @returns architecture figure
 */
export function FourLayersDiagram() {
  return (
    <figure className="overflow-hidden rounded-sm border border-border bg-surface/60 p-5 sm:p-7">
      <div className="grid gap-3 sm:grid-cols-4">
        {STEPS.map((step, i) => (
          <div key={step.name} className="relative">
            <div
              className={`rounded-sm border px-4 py-4 ${
                i === 0 ? "border-accent/50 bg-accent-muted" : "border-border bg-surface-muted"
              }`}
            >
              <p className="font-serif text-xl text-foreground">{step.name}</p>
              <p className="mt-1 font-mono text-[10px] tracking-[0.18em] uppercase text-muted">
                {step.layer}
              </p>
            </div>
            {i < STEPS.length - 1 ? (
              <div className="mkt-wire pointer-events-none absolute top-1/2 -right-3 hidden h-px w-3 bg-border sm:block" />
            ) : null}
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-sm border border-dashed border-border px-4 py-5 text-center">
        <p className="font-serif text-lg text-foreground">Collaboration</p>
        <p className="mt-1 font-mono text-[11px] text-muted">
          Collab relay → Collab agent → checkpoint → version insert
        </p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {NOTES.map((note) => (
          <div key={note.title} className="rounded-sm border border-border px-4 py-4">
            <p className="text-sm text-foreground">{note.title}</p>
            <p className="mt-1 text-xs text-muted">{note.body}</p>
          </div>
        ))}
      </div>
    </figure>
  );
}
