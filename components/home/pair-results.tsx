import { OfferCard } from "@/components/search/offer-card";
import { Button } from "@/components/ui/button";
import type { PreviewPart, PreviewResult } from "@/lib/preview/pair";

type Phase = "idle" | "loading" | "done";

export function PairResults({
  phase,
  outcome,
  category,
  oem,
  onRetry,
}: {
  phase: Phase;
  outcome: PreviewResult | null;
  category: string | null;
  oem: string;
  onRetry: () => void;
}) {
  return (
    <section id="vysledek" aria-labelledby="vysledek-nadpis" aria-busy={phase === "loading"} className="scroll-mt-28 space-y-4">
      <h2 id="vysledek-nadpis" className="font-display text-2xl font-semibold text-primary">
        {heading(phase, outcome, category, oem)}
      </h2>
      {phase === "idle" ? (
        <p aria-live="polite" className="max-w-2xl text-sm leading-6 text-muted">
          Po výběru kategorie a OEM se tady objeví jeden použitý díl a jeden aftermarket. Celý sklad sem nevypisujeme.
        </p>
      ) : null}
      {phase === "loading" ? <Loading /> : null}
      {phase === "done" && outcome?.status === "error" ? (
        <div data-testid="stav-chyba" role="alert" className="rounded-3xl border border-line bg-card px-5 py-6">
          <p className="text-sm leading-6 text-primary">{outcome.message}</p>
          <Button type="button" variant="accent" className="mt-4" onClick={onRetry}>
            Zkusit znovu
          </Button>
        </div>
      ) : null}
      {phase === "done" && outcome?.status === "empty" ? (
        <p data-testid="stav-prazdno" aria-live="polite" className="rounded-3xl border border-dashed border-line bg-card px-5 py-6 text-sm leading-6 text-muted">
          Pro kategorii {category} a OEM {oem} teď nemáme použitý díl ani aftermarket. Další kusy sem nedáváme.
        </p>
      ) : null}
      {phase === "done" && outcome?.status === "pair" ? (
        <div className="space-y-3">
          <p aria-live="polite" className="max-w-2xl text-sm leading-6 text-muted">
            Jeden použitý díl a jeden aftermarket. Další kusy sem nedáváme.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <PartSlot testId="karta-pouzity" label="Použitý díl" part={outcome.used} empty="Použitý díl pro tohle OEM teď nemáme." />
            <PartSlot
              testId="karta-aftermarket"
              label="Aftermarket"
              part={outcome.aftermarket}
              empty="Aftermarket pro tohle OEM teď nemáme."
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}

function heading(phase: Phase, outcome: PreviewResult | null, category: string | null, oem: string): string {
  if (phase === "loading") return "Hledáme díl";
  if (phase === "done" && outcome?.status === "error") return "Hledání se nepovedlo";
  if (phase === "done" && outcome?.status === "empty") return "Nic jsme nenašli";
  if (phase === "done" && outcome?.status === "pair" && category) return `Výsledek pro ${category}, OEM ${oem}`;
  return "Výsledek";
}

function Loading() {
  return (
    <div data-testid="stav-nacitani" aria-live="polite" className="grid gap-4 md:grid-cols-2">
      <p className="text-sm font-semibold text-primary md:col-span-2">Hledáme použitý díl a aftermarket.</p>
      <div className="h-64 rounded-3xl border border-line bg-surface" aria-hidden />
      <div className="h-64 rounded-3xl border border-line bg-surface" aria-hidden />
    </div>
  );
}

function PartSlot({
  testId,
  label,
  part,
  empty,
}: {
  testId: string;
  label: string;
  part: PreviewPart | null;
  empty: string;
}) {
  if (!part) {
    return (
      <div data-testid={testId} className="flex min-w-0 flex-col justify-center rounded-3xl border border-dashed border-line bg-card px-5 py-6">
        <h3 className="font-display text-lg font-semibold">{label}</h3>
        <p className="mt-2 text-sm leading-6 text-muted">{empty}</p>
      </div>
    );
  }
  return (
    <div data-testid={testId} className="min-w-0 space-y-2">
      <p className="text-sm font-semibold text-cta">{label}</p>
      <OfferCard
        item={{
          title: part.title,
          conditionLabel: part.conditionLabel,
          originLabel: part.originLabel,
          conditionDetail: part.conditionDetail,
          oemNumber: part.oemNumber,
          priceCzk: part.priceCzk,
          deliveryLeadTime: part.deliveryLeadTime,
          imageUrl: part.imageUrl,
          badge: label,
        }}
      />
    </div>
  );
}
