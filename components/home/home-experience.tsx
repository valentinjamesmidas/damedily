"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CategoryMap } from "@/components/home/category-map";
import { DILOBOT_SPEC_MISSING, DilobotPanel } from "@/components/home/dilobot-panel";
import { PairResults } from "@/components/home/pair-results";
import { PhotoPanel } from "@/components/home/photo-panel";
import { Button } from "@/components/ui/button";
import { PART_CATEGORIES } from "@/lib/copy";
import type { PublicStockItem } from "@/lib/inventory/public";
import type { PreviewResult } from "@/lib/preview/pair";
import { runPreviewSearch } from "@/lib/preview/search";
import type { ClientSearchQuery } from "@/lib/search/public-offer";

const fieldClass =
  "mt-1 w-full rounded-2xl border border-line bg-background px-3 py-2 text-base text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2";

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

export function HomeExperience({
  items,
  dilobotLive,
  fixtures,
  photoSearch,
}: {
  items: PublicStockItem[];
  dilobotLive: boolean;
  fixtures: boolean;
  photoSearch: boolean;
}) {
  const [category, setCategory] = useState<string | null>(null);
  const [oem, setOem] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const [outcome, setOutcome] = useState<PreviewResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestRef = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      abortRef.current?.abort();
    };
  }, []);

  async function search(nextCategory: string, nextOem: string) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const id = ++requestRef.current;
    setFormError(null);
    setPhase("loading");
    setOutcome(null);
    try {
      const result = await runPreviewSearch({
        category: nextCategory,
        oemNumber: nextOem,
        fixtures,
        stock: items,
        signal: controller.signal,
      });
      if (!mounted.current || id !== requestRef.current) return;
      setOutcome(result);
      setPhase("done");
    } catch (error) {
      if (isAbort(error) || controller.signal.aborted) return;
      if (!mounted.current || id !== requestRef.current) return;
      setOutcome({ status: "error", message: "Hledání se přerušilo. Zkuste to znovu." });
      setPhase("done");
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!category) {
      setFormError("Nejdřív vyberte kategorii.");
      return;
    }
    if (!oem.trim()) {
      setFormError("Zadejte OEM číslo.");
      return;
    }
    void search(category, oem.trim());
  }

  function onDilobot(query: ClientSearchQuery): boolean {
    const match = PART_CATEGORIES.find(
      (item) => item.toLocaleLowerCase("cs-CZ") === (query.category ?? "").trim().toLocaleLowerCase("cs-CZ"),
    );
    const oemNumber = query.oemNumber?.trim() ?? "";
    if (!match || !oemNumber) {
      setFormError(DILOBOT_SPEC_MISSING);
      return false;
    }
    setCategory(match);
    setOem(oemNumber);
    void search(match, oemNumber);
    return true;
  }

  return (
    <div className="space-y-12">
      <section id="hledani" aria-labelledby="hledani-nadpis" className="scroll-mt-28 space-y-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-cta">1 Kategorie, 2 OEM</p>
          <h1 id="hledani-nadpis" className="mt-2 font-display text-3xl font-semibold leading-tight tracking-tight text-primary sm:text-5xl">
            Nejdřív kategorie, potom OEM.
          </h1>
          <p className="mt-3 text-base leading-7 text-muted">
            Ukážeme jeden použitý díl a jeden aftermarket. Celý sklad tady nevypsujeme. Vlastní sklad je na provozovně,
            díl odjinud jede na kontrolu 4–5 pracovních dní.
          </p>
        </div>
        <CategoryMap
          category={category}
          onSelect={(value) => {
            setCategory(value);
            setFormError(null);
          }}
        />
        <p aria-live="polite" className="text-sm text-muted">
          {category ? `Vybraná kategorie: ${category}.` : "Kategorie není vybraná."}
        </p>
        <form onSubmit={onSubmit} className="space-y-3" aria-describedby={formError ? "oem-chyba" : undefined}>
          <label className="block text-sm font-semibold text-primary" htmlFor="oem-cislo">
            OEM číslo
            <input
              id="oem-cislo"
              className={fieldClass}
              value={oem}
              maxLength={40}
              autoComplete="off"
              spellCheck={false}
              inputMode="text"
              aria-invalid={formError ? true : undefined}
              onChange={(event) => {
                setOem(event.target.value);
                setFormError(null);
              }}
            />
          </label>
          {formError ? (
            <p id="oem-chyba" role="alert" className="text-sm font-semibold text-primary">
              {formError}
            </p>
          ) : null}
          <Button type="submit" variant="accent" disabled={phase === "loading"}>
            {phase === "loading" ? "Hledáme…" : "Hledat díl"}
          </Button>
        </form>
      </section>
      <PairResults
        phase={phase}
        outcome={outcome}
        category={category}
        oem={oem.trim()}
        onRetry={() => {
          if (category && oem.trim()) void search(category, oem.trim());
        }}
      />
      <section id="dilobot" aria-labelledby="dilobot-nadpis" className="scroll-mt-28 rounded-3xl border border-line bg-card p-4 sm:p-6">
        <h2 id="dilobot-nadpis" className="font-display text-2xl font-semibold text-primary">
          Dílobot
        </h2>
        <div className="mt-4">
          <DilobotPanel live={dilobotLive} onSearch={onDilobot} />
        </div>
      </section>
      {photoSearch ? (
        <section id="foto" aria-labelledby="foto-nadpis" className="scroll-mt-28 rounded-3xl border border-line bg-card p-4 sm:p-6">
          <h2 id="foto-nadpis" className="font-display text-2xl font-semibold text-primary">
            Hledání podle fotky
          </h2>
          <div className="mt-4">
            <PhotoPanel />
          </div>
        </section>
      ) : null}
    </div>
  );
}
