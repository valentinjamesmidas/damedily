import { describe, expect, it, vi } from "vitest";
import type { PublicStockItem } from "@/lib/inventory/public";
import { EMPTY_OEM, ERROR_OEM, FIXTURE_CATEGORY, FIXTURE_OEM } from "@/lib/preview/fixtures";
import { runPreviewSearch } from "@/lib/preview/search";
import { OWN_STOCK_AVAILABILITY } from "@/lib/white-label";

function stock(overrides: Partial<PublicStockItem> = {}): PublicStockItem {
  return {
    id: "sklad-1",
    titleCs: "Brzdový kotouč ze skladu",
    oemNumber: "8K0615301",
    partCategory: "Brzdy",
    vehicleCompatibility: [],
    tireSpecs: null,
    sellingPriceCzk: 1750,
    stockQuantity: 2,
    placementType: "action_offer",
    images: ["/placeholder-dil.svg"],
    partCondition: "pouzity",
    originKind: "oem",
    conditionDetail: "Použitý, skladový kus.",
    ...overrides,
  };
}

function sse(events: unknown[]): string {
  return events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("");
}

function offer(partial: Record<string, unknown>) {
  return {
    type: "offer",
    phase: "first",
    offer: {
      titleCs: "Díl",
      descriptionCs: null,
      oemNumber: "8K0615301",
      condition: "novy",
      conditionLabel: "Nový",
      conditionDetail: "Nový díl z druhovýroby.",
      originKind: "druhovyroba",
      originLabel: "Druhovýroba",
      warehouseLabel: "Externí nabídka – Sektor A",
      sellingPriceCzk: 2600,
      deliveryLeadTime: "4–5 pracovních dní",
      images: ["/placeholder-dil.svg"],
      ...partial,
    },
  };
}

function jsonResponse(body: string, status = 200): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(body));
      controller.close();
    },
  });
  return new Response(stream, { status, headers: { "Content-Type": "text/event-stream" } });
}

describe("hledání náhledu", () => {
  it("fixture nevolá síť a vrátí dvojici, prázdno nebo chybu", async () => {
    const fetchImpl = vi.fn();
    const pair = await runPreviewSearch({
      category: FIXTURE_CATEGORY,
      oemNumber: "1K0 615 301 AA",
      fixtures: true,
      stock: [stock({ titleCs: "Tohle se nesmí vypsat" })],
      fetchImpl,
    });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(pair.status).toBe("pair");
    if (pair.status !== "pair") return;
    expect(pair.used?.title).toBe("Brzdový kotouč přední");
    expect(pair.aftermarket?.originKind).toBe("druhovyroba");
    expect(JSON.stringify(pair)).not.toContain("Tohle se nesmí vypsat");

    const empty = await runPreviewSearch({
      category: FIXTURE_CATEGORY,
      oemNumber: EMPTY_OEM,
      fixtures: true,
      stock: [],
      fetchImpl,
    });
    expect(empty).toEqual({ status: "empty" });

    const failed = await runPreviewSearch({
      category: "Motor",
      oemNumber: ERROR_OEM,
      fixtures: true,
      stock: [],
      fetchImpl,
    });
    expect(failed.status).toBe("error");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("v produkci fixture přepínač ignoruje a hledá přes síť", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const fetchImpl = vi.fn(async () => jsonResponse(sse([{ type: "status", status: "completed" }])));
    const result = await runPreviewSearch({
      category: FIXTURE_CATEGORY,
      oemNumber: FIXTURE_OEM,
      fixtures: true,
      stock: [],
      fetchImpl,
    });
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(result).toEqual({ status: "empty" });
    vi.unstubAllEnvs();
  });

  it("bez fixture spojí vlastní sklad a stream a jiný díl nevybere", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(
        sse([
          offer({}),
          { type: "offer", phase: "alternative", offer: offer({ titleCs: "Jiná kategorie", oemNumber: "NEPATRI" }).offer },
          { type: "status", status: "completed" },
        ]),
      ),
    );
    const result = await runPreviewSearch({
      category: "Brzdy",
      oemNumber: "8K0615301",
      fixtures: false,
      stock: [
        stock(),
        stock({
          id: "jiny",
          titleCs: "Filtr, který se nesmí ukázat",
          oemNumber: "ZZZ1",
          partCategory: "Filtry",
          partCondition: "novy",
          originKind: "druhovyroba",
        }),
      ],
      fetchImpl,
    });
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(result.status).toBe("pair");
    if (result.status !== "pair") return;
    expect(result.used?.title).toBe("Brzdový kotouč ze skladu");
    expect(result.used?.deliveryLeadTime).toBe(OWN_STOCK_AVAILABILITY);
    expect(result.aftermarket?.originKind).toBe("druhovyroba");
    expect(JSON.stringify(result)).not.toContain("Filtr, který se nesmí ukázat");
  });

  it("prázdný stream a sklad bez shody je prázdný stav, pád sítě je chyba", async () => {
    const emptyFetch = vi.fn(async () => jsonResponse(sse([{ type: "status", status: "completed" }])));
    const empty = await runPreviewSearch({
      category: "Brzdy",
      oemNumber: "NENI",
      fixtures: false,
      stock: [stock()],
      fetchImpl: emptyFetch,
    });
    expect(empty).toEqual({ status: "empty" });

    const down = await runPreviewSearch({
      category: "Brzdy",
      oemNumber: FIXTURE_OEM,
      fixtures: false,
      stock: [],
      fetchImpl: vi.fn(async () => new Response("ne", { status: 503 })),
    });
    expect(down).toEqual({ status: "error", message: "Hledání teď nejde spustit." });

    const thrown = await runPreviewSearch({
      category: "Brzdy",
      oemNumber: FIXTURE_OEM,
      fixtures: false,
      stock: [],
      fetchImpl: vi.fn(async () => {
        throw new Error("síť");
      }),
    });
    expect(thrown.status).toBe("error");
  });

  it("událost error ze streamu je chybový stav", async () => {
    const result = await runPreviewSearch({
      category: "Brzdy",
      oemNumber: "8K0615301",
      fixtures: false,
      stock: [stock()],
      fetchImpl: vi.fn(async () => jsonResponse(sse([{ type: "error", message: "Hledání se nepodařilo dokončit." }]))),
    });
    expect(result).toEqual({ status: "error", message: "Hledání se nepodařilo dokončit." });
  });
});
