"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { TrustPillars } from "@/components/trust-pillars";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Úvod" },
  { href: "/#hledani", label: "Hledání" },
  { href: "/#dilobot", label: "Dílobot" },
  { href: "/ucet", label: "Můj účet" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-background">
        <div className="h-1 bg-accent" aria-hidden />
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link
            href="/"
            className="min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            onClick={() => setOpen(false)}
          >
            <BrandLogo />
          </Link>
          <button
            type="button"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 md:hidden"
            aria-expanded={open}
            aria-controls="hlavni-menu"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            <span className="sr-only">{open ? "Zavřít menu" : "Otevřít menu"}</span>
          </button>
          <nav aria-label="Hlavní" className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <NavLink key={link.href} href={link.href} pathname={pathname} />
            ))}
          </nav>
        </div>
        {open ? (
          <nav id="hlavni-menu" aria-label="Hlavní mobilní" className="space-y-1 px-4 pb-4 md:hidden">
            {links.map((link) => (
              <NavLink key={link.href} href={link.href} pathname={pathname} onClick={() => setOpen(false)} />
            ))}
          </nav>
        ) : null}
      </header>
      <details className="border-b border-line bg-surface text-primary md:hidden">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Pilíře důvěry
        </summary>
        <TrustPillars embedded />
      </details>
      <div className="hidden md:block">
        <TrustPillars />
      </div>
    </>
  );
}

function NavLink({ href, pathname, onClick }: { href: string; pathname: string; onClick?: () => void }) {
  const label = links.find((link) => link.href === href)?.label ?? href;
  const active = pathname === href;
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "block rounded-full px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2",
        active ? "bg-surface text-primary" : "text-muted hover:text-primary",
      )}
    >
      {label}
    </Link>
  );
}
