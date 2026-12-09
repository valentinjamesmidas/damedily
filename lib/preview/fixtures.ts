import { compactOem } from "@/lib/search/oem";
import { EXTERNAL_DELIVERY_LEAD_TIME, OWN_STOCK_AVAILABILITY } from "@/lib/white-label";
import type { PreviewPart, PreviewResult } from "@/lib/preview/pair";

export const FIXTURE_OEM = "1K0615301AA";
export const FIXTURE_CATEGORY = "Brzdy";
export const EMPTY_OEM = "000000";
export const ERROR_OEM = "CHYBA";

const FAILED = "Hledání se nepodařilo dokončit.";

const used: PreviewPart = {
  id: "fixture-pouzity",
  title: "Brzdový kotouč přední",
  condition: "pouzity",
  originKind: "oem",
  conditionLabel: "Použitý",
  originLabel: "OEM",
  conditionDetail: "Použitý, bez prasklin na třecí ploše. Stav znovu ověří technik na provozovně.",
  oemNumber: FIXTURE_OEM,
  priceCzk: 1890,
  deliveryLeadTime: OWN_STOCK_AVAILABILITY,
  imageUrl: "/placeholder-dil.svg",
  fromStock: true,
};

const aftermarket: PreviewPart = {
  id: "fixture-aftermarket",
  title: "Brzdový kotouč přední – druhovýroba",
  condition: "novy",
  originKind: "druhovyroba",
  conditionLabel: "Nový",
  originLabel: "Druhovýroba",
  conditionDetail: "Nový díl z druhovýroby.",
  oemNumber: FIXTURE_OEM,
  priceCzk: 2490,
  deliveryLeadTime: EXTERNAL_DELIVERY_LEAD_TIME,
  imageUrl: "/placeholder-dil.svg",
  fromStock: false,
};

/** Náhled bez klíčů. Jiné OEM než známá fixture, prázdný kód a chyba vymýšlený díl nevrátí. */
export function fixtureResult(category: string, oemNumber: string): PreviewResult {
  const oem = compactOem(oemNumber);
  if (oem === compactOem(ERROR_OEM)) return { status: "error", message: FAILED };
  if (oem === compactOem(EMPTY_OEM) || oem === "PRAZDNO") return { status: "empty" };
  const sameCategory = category.trim().toLocaleLowerCase("cs-CZ") === FIXTURE_CATEGORY.toLocaleLowerCase("cs-CZ");
  if (oem === compactOem(FIXTURE_OEM) && sameCategory) {
    return { status: "pair", used, aftermarket };
  }
  return { status: "empty" };
}
