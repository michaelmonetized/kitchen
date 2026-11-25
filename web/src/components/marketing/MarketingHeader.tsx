"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { KitchenMark } from "./KitchenMark";

const NAV = [
  { href: "/#four-layers", label: "Architecture", n: "01" },
  { href: "/#three-modes", label: "Work modes", n: "02" },
  { href: "/discover", label: "Discover", n: "03" },
  { href: "/vision", label: "Vision", n: "04" },
  { href: "/mission", label: "Mission", n: "05" },
  { href: "/pricing", label: "Pricing", n: "06" },
] as const;

/**
 * Marketing header
 *
 * Fixed film bar. Transparent over the hero, solid after scroll. Full-page
 * type menu on small screens.
 *
 * @returns site header
 */
export function MarketingHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const root = document.documentElement;
    if (open) root.classList.add("mkt-lock");
    else root.classList.remove("mkt-lock");
    return () => root.classList.remove("mkt-lock");
  }, [open]);

  return (
    <>
      <header className={`mkt-header${scrolled || open ? " is-scrolled" : ""}`}>
        <div className="mx-auto flex h-[4.5rem] max-w-[1440px] items-center justify-between px-5 sm:px-8">
          <Link href="/" className="group flex items-center gap-2.5" data-cursor="home">
            <KitchenMark className="h-7 w-7 text-accent transition-transform duration-500 group-hover:rotate-12" />
            <span className="font-serif text-xl tracking-tight text-foreground">Kitchen</span>
          </Link>

          <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} className="mkt-nav-link" data-cursor={item.label}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-4">
            <Link
              href="/sign-in"
              className="mkt-nav-link hidden sm:inline"
              data-cursor="enter"
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="mkt-btn mkt-btn-fill !hidden !px-5 !py-2 sm:!inline-flex"
              data-cursor="join"
            >
              <span>Open the beta</span>
            </Link>
            <button
              type="button"
              className="relative flex h-10 w-10 items-center justify-center lg:hidden"
              aria-expanded={open}
              aria-label={open ? "Close menu" : "Open menu"}
              data-cursor="menu"
              onClick={() => setOpen((v) => !v)}
            >
              <span
                className={`absolute h-px w-5 bg-foreground transition-transform duration-500 ${
                  open ? "translate-y-0 rotate-45" : "-translate-y-1.5"
                }`}
              />
              <span
                className={`absolute h-px w-5 bg-foreground transition-transform duration-500 ${
                  open ? "translate-y-0 -rotate-45" : "translate-y-1.5"
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      {open ? (
        <div className="mkt-menu lg:hidden" role="dialog" aria-label="Menu">
          <nav className="flex flex-col gap-1">
            {NAV.map((item, i) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex items-baseline gap-4"
                style={{ animation: `mkt-rise 0.8s cubic-bezier(0.16, 1, 0.3, 1) ${0.05 * i}s both` }}
              >
                <span className="font-mono text-[10px] tracking-[0.2em] text-accent">{item.n}</span>
                <span className="mkt-line">
                  <span>{item.label}</span>
                </span>
              </Link>
            ))}
          </nav>
          <div className="mt-12 flex flex-wrap items-center gap-3">
            <Link href="/sign-up" className="mkt-btn mkt-btn-fill shrink-0" onClick={() => setOpen(false)}>
              <span>Open the beta</span>
            </Link>
            <Link href="/sign-in" className="mkt-btn mkt-btn-ghost shrink-0" onClick={() => setOpen(false)}>
              Sign in
            </Link>
          </div>
        </div>
      ) : null}
    </>
  );
}
