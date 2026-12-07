"use client";

import { FileCheck, RotateCcw, ShieldCheck, Wrench, type LucideIcon } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const pillars: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: ShieldCheck,
    title: "Ruční kontrola",
    text: "Každý díl kontroluje technik na provozovně.",
  },
  {
    icon: FileCheck,
    title: "Písemná záruka",
    text: "Funkčnost a kompatibilita se zárukou a fotoprotokolem z kontroly.",
  },
  {
    icon: Wrench,
    title: "Pečlivost",
    text: "Úchyty, lak, závity i elektronika bereme do detailu.",
  },
  {
    icon: RotateCcw,
    title: "Vrácení peněz",
    text: "Když díl při vstupní kontrole nevyhoví, blokaci uvolníme nebo zajistíme jiný kus.",
  },
];

export function TrustPillars({ embedded = false }: { embedded?: boolean }) {
  const reduce = useReducedMotion();
  const list = (
      <ul className={cn("mx-auto grid max-w-6xl gap-3 px-4 py-4 sm:grid-cols-2 lg:grid-cols-4", embedded && "pt-3")}>
        {pillars.map((pillar, index) => (
          <motion.li
            key={pillar.title}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: reduce ? 0 : index * 0.05 }}
            className="flex min-w-0 gap-3 rounded-2xl bg-background px-3 py-3"
          >
            <pillar.icon className="mt-0.5 h-5 w-5 shrink-0 text-cta" aria-hidden />
            <span className="min-w-0">
              <span className="block font-display text-sm font-semibold">{pillar.title}</span>
              <span className="mt-1 block text-sm leading-5 text-muted">{pillar.text}</span>
            </span>
          </motion.li>
        ))}
      </ul>
  );

  if (embedded) return list;

  return (
    <section aria-label="Pilíře důvěry" className="border-b border-line bg-surface text-primary">
      {list}
    </section>
  );
}
