import Link from "next/link";

const links = [
  { href: "/obchodni-podminky", label: "Obchodní podmínky" },
  { href: "/reklamace", label: "Reklamace" },
  { href: "/odstoupeni", label: "Odstoupení do 14 dnů" },
  { href: "/admin", label: "Administrace" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>DámeDíly.cz je prodávající. Údaje firmy doplní obchodní podmínky.</p>
        <nav aria-label="Právní" className="flex flex-wrap gap-x-4 gap-y-2">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-sm font-semibold text-primary underline decoration-line underline-offset-2 hover:text-cta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
