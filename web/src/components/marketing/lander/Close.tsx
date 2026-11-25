import Link from "next/link";
import { Magnetic } from "../Magnetic";

/**
 * Close
 *
 * Assume they already decided. The editor is enough. The rest is a folder.
 *
 * @returns final call
 */
export function Close() {
  return (
    <section className="relative overflow-hidden border-t border-border px-5 py-28 sm:px-8 sm:py-36">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(232,148,58,0.12),transparent_60%)]" />
      <div className="relative mx-auto max-w-[1440px]">
        <p className="mkt-kicker">06 — You’re already working</p>
        <h2 className="mkt-display mt-6 max-w-5xl text-[clamp(3rem,9vw,8.5rem)] text-foreground">
          Your editor
          <br />
          <span className="italic text-foreground/60">is already enough.</span>
        </h2>
        <p className="mt-8 max-w-lg text-lg text-muted">
          The rest is a folder at{" "}
          <span className="font-mono text-foreground">$HOME/Projects</span>. Open the beta. Save
          in Zed, nvim, or VS Code. Watch the version land.
        </p>
        <div className="mt-12 flex flex-wrap items-center gap-4">
          <Magnetic>
            <Link href="/sign-up" className="mkt-btn mkt-btn-fill" data-cursor="join">
              <span>Open the beta</span>
            </Link>
          </Magnetic>
          <Link href="/pricing" className="mkt-btn mkt-btn-ghost" data-cursor="price">
            Pricing
          </Link>
        </div>
      </div>
    </section>
  );
}
