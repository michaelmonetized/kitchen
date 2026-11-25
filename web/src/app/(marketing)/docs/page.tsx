import Link from "next/link";
import type { Metadata } from "next";
import { PageFrame } from "@/components/marketing/PageFrame";

export const metadata: Metadata = {
  title: "Documentation",
  description: "Kitchen vision, mission, and the six invariants.",
};

const PAGES = [
  {
    href: "/vision",
    title: "Vision",
    summary: "Cloud holds truth. Disk is a mirror. Four layers, one model.",
  },
  {
    href: "/mission",
    title: "Mission",
    summary: "Make the model obvious — storage, sync, work, collaboration — without git habits.",
  },
] as const;

const INVARIANTS = [
  "Files are rows — User root, Org, and Project are dir files",
  "Versions are insert-only — no upsert on content",
  "Mirror is a view — web talks to the Sync Store directly",
  "Sync is live",
  "Merge is human — Pierre line-pick",
  "Collab is protocol, not a fourth table",
] as const;

export default function DocsPage() {
  return (
    <PageFrame>
        <p className="mkt-kicker">Documentation</p>
        <h1 className="mkt-display mt-4 text-5xl text-foreground sm:text-6xl">
          Learn the Kitchen model
        </h1>
        <p className="mt-4 text-lg text-muted leading-relaxed">
          Two pages. Then the product. The running code is the rest of the spec.
        </p>

        <section className="mt-12 space-y-4">
          {PAGES.map((page) => (
            <Link
              key={page.href}
              href={page.href}
              className="block rounded-xl border border-border bg-surface p-6 transition-colors hover:border-border-strong"
            >
              <h2 className="text-lg font-semibold text-foreground">{page.title}</h2>
              <p className="mt-2 text-sm text-muted">{page.summary}</p>
            </Link>
          ))}
        </section>

        <section className="mt-12 rounded-xl border border-border bg-surface-muted p-6">
          <h2 className="text-lg font-semibold text-foreground">Six invariants</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
            {INVARIANTS.map((inv) => (
              <li key={inv}>{inv}</li>
            ))}
          </ol>
        </section>

        <section className="mt-12 rounded-sm border border-accent/30 bg-accent-muted p-6 text-center">
          <p className="font-medium text-foreground">Ready to try it?</p>
          <Link href="/sign-up" className="mkt-btn mkt-btn-fill mt-4">
            <span>Open the beta</span>
          </Link>
        </section>
    </PageFrame>
  );
}
