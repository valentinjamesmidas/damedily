import { describe, expect, it } from "vitest";
import type { PublicStockItem } from "@/lib/inventory/public";
import { OWN_STOCK_AVAILABILITY } from "@/lib/white-label";
import { resultFromParts, selectPreviewPair, stockToPreviewPart, type PreviewPart } from "@/lib/preview/pair";

function part(overrides: Partial<PreviewPart> & Pick<PreviewPart, "id" | "condition" | "originKind" | "priceCzk">): PreviewPart {
  return {
    title: overrides.id,
    conditionLabel: overrides.condition === "pouzity" ? "Použitý" : "Nový",
    originLabel: overrides.originKind === "druhovyroba" ? "Druhovýroba" : "OEM",
    conditionDetail: "Stav je v evidenci.",
    oemNumber: "1K0615301AA",
    deliveryLeadTime: "4–5 pracovních dní",
    imageUrl: null,
    fromStock: false,
    ...overrides,
  };
}

function stock(overrides: Partial<PublicStockItem> = {}): PublicStockItem {
  return {
    id: "sklad-1",
    titleCs: "Rameno",
    oemNumber: "8K0407151",
    partCategory: "Podvozek",
    vehicleCompatibility: [],
    tireSpecs: null,
    sellingPriceCzk: 2100,
    stockQuantity: 1,
    placementType: "permanent_offer",
    images: ["/placeholder-dil.svg"],
    partCondition: "pouzity",
    originKind: "oem",
    conditionDetail: "Použitý, bez trhlin.",
    ...overrides,
  };
}

describe("dvojice náhledu", () => {
  it("nechá nejlevnější použitý a nejlevnější nový aftermarket", () => {
    const pair = selectPreviewPair([
      part({ id: "drahý-použitý", condition: "pouzity", originKind: "oem", priceCzk: 4000 }),
      part({ id: "levný-použitý", condition: "pouzity", originKind: "oem", priceCzk: 1800 }),
      part({ id: "drahá-druhovýroba", condition: "novy", originKind: "druhovyroba", priceCzk: 3000 }),
      part({ id: "levná-druhovýroba", condition: "novy", originKind: "druhovyroba", priceCzk: 2200 }),
      part({ id: "nové-oem", condition: "novy", originKind: "oem", priceCzk: 1000 }),
    ]);
    expect(pair.used?.id).toBe("levný-použitý");
    expect(pair.aftermarket?.id).toBe("levná-druhovýroba");
  });

  it("stejný kus nedá do obou slotů a při stejné ceně vezme vlastní sklad", () => {
    const only = part({
      id: "jeden",
      condition: "pouzity",
      originKind: "druhovyroba",
      priceCzk: 900,
    });
    const same = selectPreviewPair([only]);
    expect(same.used?.id).toBe("jeden");
    expect(same.aftermarket).toBeNull();

    const pair = selectPreviewPair([
      part({ id: "cizí", condition: "pouzity", originKind: "oem", priceCzk: 1500, fromStock: false }),
      part({ id: "náš", condition: "pouzity", originKind: "oem", priceCzk: 1500, fromStock: true }),
    ]);
    expect(pair.used?.id).toBe("náš");
  });

  it("nový OEM bez druhovýroby a bez použitého kusu je prázdný výsledek", () => {
    expect(resultFromParts([part({ id: "oem", condition: "novy", originKind: "oem", priceCzk: 1000 })])).toEqual({
      status: "empty",
    });
  });

  it("ze skladu složí kartu a nákupní cenu do ní nedá", () => {
    const item = stock();
    const card = stockToPreviewPart(item);
    expect(card?.deliveryLeadTime).toBe(OWN_STOCK_AVAILABILITY);
    expect(card?.fromStock).toBe(true);
    expect(JSON.stringify(card)).not.toContain("cost");
    expect(stockToPreviewPart(stock({ partCondition: null }))).toBeNull();
    expect(stockToPreviewPart(stock({ stockQuantity: 0 }))).toBeNull();
  });
});
