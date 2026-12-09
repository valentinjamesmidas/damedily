import {
  Car,
  Cog,
  Disc,
  Filter,
  LifeBuoy,
  Lightbulb,
  Settings,
  Thermometer,
  Wind,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { PART_CATEGORIES } from "@/lib/copy";
import { cn } from "@/lib/utils";

const ICONS: Record<(typeof PART_CATEGORIES)[number], LucideIcon> = {
  Brzdy: Disc,
  Karoserie: Car,
  Motor: Cog,
  Elektro: Zap,
  Podvozek: Wrench,
  Filtry: Filter,
  Osvětlení: Lightbulb,
  Chlazení: Thermometer,
  Výfuk: Wind,
  "Spojka a převodovka": Settings,
  Pneu: LifeBuoy,
};

export function CategoryMap({
  category,
  onSelect,
}: {
  category: string | null;
  onSelect: (category: string) => void;
}) {
  return (
    <div role="group" aria-label="Kategorie dílů" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {PART_CATEGORIES.map((item) => {
        const Icon = ICONS[item];
        const selected = category === item;
        return (
          <button
            key={item}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(item)}
            className={cn(
              "flex min-h-11 min-w-0 items-center gap-2 rounded-2xl border px-2.5 py-2 text-left text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2",
              selected ? "border-cta bg-surface" : "border-line bg-card",
            )}
          >
            <span
              className={cn(
                "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                selected ? "bg-cta text-cta-foreground" : "bg-surface text-primary",
              )}
              aria-hidden
            >
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 leading-tight">{item}</span>
          </button>
        );
      })}
    </div>
  );
}
