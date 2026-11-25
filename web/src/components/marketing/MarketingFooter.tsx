import Link from "next/link";
import { KitchenMark } from "./KitchenMark";

/**
 * Marketing footer
 *
 * Giant wordmark, short model, three columns of links.
 *
 * @returns site footer
 */
export function MarketingFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-border">
      <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20">
        <div className="flex flex-col gap-12 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-sm">
            <div className="flex items-center gap-2.5">
              <KitchenMark className="h-6 w-6 text-accent" />
              <p className="font-serif text-xl text-foreground">Kitchen</p>
            </div>
            <p className="mt-5 text-sm leading-relaxed text-muted">
              Cloud holds truth. Disk is a mirror. Save inserts history. Sync is always on.
            </p>
            <p className="mt-4 font-mono text-[10px] tracking-[0.18em] uppercase text-muted">
              Codename — not the final name
            </p>
          </div>
          <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3">
            <FooterCol
              title="Product"
              links={[
                { href: "/#four-layers", label: "Architecture" },
                { href: "/#three-modes", label: "Work modes" },
                { href: "/pricing", label: "Pricing" },
                { href: "/discover", label: "Discover" },
              ]}
            />
            <FooterCol
              title="Learn"
              links={[
                { href: "/vision", label: "Vision" },
                { href: "/mission", label: "Mission" },
                { href: "/docs", label: "Model" },
              ]}
            />
            <FooterCol
              title="Account"
              links={[
                { href: "/sign-up", label: "Open the beta" },
                { href: "/sign-in", label: "Sign in" },
              ]}
            />
          </div>
        </div>
        <p className="pointer-events-none mt-16 select-none font-serif text-[clamp(4.5rem,18vw,14rem)] leading-[0.8] tracking-[-0.06em] text-foreground opacity-5">
          Kitchen
        </p>
        <p className="mt-6 font-mono text-[10px] tracking-[0.18em] uppercase text-muted">
          © {new Date().getFullYear()} Kitchen (codename)
        </p>
      </div>
    </footer>
  );
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: ReadonlyArray<{ href: string; label: string }>;
}) {
  return (
    <div>
      <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-muted">{title}</p>
      <ul className="mt-4 space-y-2.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-muted-foreground transition-colors hover:text-foreground">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
