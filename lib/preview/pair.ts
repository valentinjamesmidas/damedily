import type { PublicStockItem } from "@/lib/inventory/public";
import { compactOem } from "@/lib/search/oem";
import type { PublicOffer } from "@/lib/white-label";
import { OWN_STOCK_AVAILABILITY } from "@/lib/white-label";

export type PreviewPart = {
  id: string;
  title: string;
  condition: "pouzity" | "novy";
  originKind: "oem" | "druhovyroba" | "neuvedeno";
  conditionLabel: string;
  originLabel: string;
  conditionDetail: string | null;
  oemNumber: string | null;
  priceCzk: number;
  deliveryLeadTime: string;
  imageUrl: string | null;
  fromStock: boolean;
};

export type PreviewPair = {
  used: PreviewPart | null;
  aftermarket: PreviewPart | null;
};

export type PreviewResult =
  | ({ status: "pair" } & PreviewPair)
  | { status: "empty" }
  | { status: "error"; message: string };

function dedupeKey(part: PreviewPart): string {
  return [part.condition, part.originKind, compactOem(part.oemNumber), String(part.priceCzk), part.title].join("|");
}

function dedupe(parts: readonly PreviewPart[]): PreviewPart[] {
  const map = new Map<string, PreviewPart>();
  for (const part of parts) {
    const key = dedupeKey(part);
    const existing = map.get(key);
    if (!existing || (part.fromStock && !existing.fromStock)) map.set(key, part);
  }
  return [...map.values()];
}

function byPriceThenStock(left: PreviewPart, right: PreviewPart): number {
  if (left.priceCzk !== right.priceCzk) return left.priceCzk - right.priceCzk;
  if (left.fromStock !== right.fromStock) return left.fromStock ? -1 : 1;
  return left.id.localeCompare(right.id);
}

function byAftermarket(left: PreviewPart, right: PreviewPart): number {
  const leftNew = left.condition === "novy" ? 0 : 1;
  const rightNew = right.condition === "novy" ? 0 : 1;
  if (leftNew !== rightNew) return leftNew - rightNew;
  return byPriceThenStock(left, right);
}

/** Jeden použitý díl a jeden aftermarket. Stejný kus nesmí obsadit oba sloty. */
export function selectPreviewPair(parts: readonly PreviewPart[]): PreviewPair {
  const unique = dedupe(parts);
  const used = unique.filter((part) => part.condition === "pouzity").sort(byPriceThenStock)[0] ?? null;
  const aftermarket =
    unique
      .filter((part) => part.originKind === "druhovyroba" && part.id !== used?.id)
      .sort(byAftermarket)[0] ?? null;
  return { used, aftermarket };
}

export function resultFromParts(parts: readonly PreviewPart[]): PreviewResult {
  const pair = selectPreviewPair(parts);
  if (!pair.used && !pair.aftermarket) return { status: "empty" };
  return { status: "pair", ...pair };
}

function originLabel(kind: PreviewPart["originKind"]): string {
  if (kind === "oem") return "OEM";
  if (kind === "druhovyroba") return "Druhovýroba";
  return "V podkladu neuvedeno";
}

export function stockToPreviewPart(item: PublicStockItem): PreviewPart | null {
  if (!item.partCondition || item.stockQuantity <= 0) return null;
  if (!Number.isFinite(item.sellingPriceCzk) || item.sellingPriceCzk < 0) return null;
  const originKind = item.originKind ?? "neuvedeno";
  return {
    id: `sklad-${item.id}`,
    title: item.titleCs,
    condition: item.partCondition,
    originKind,
    conditionLabel: item.partCondition === "pouzity" ? "Použitý" : "Nový",
    originLabel: originLabel(originKind),
    conditionDetail: item.conditionDetail,
    oemNumber: item.oemNumber,
    priceCzk: item.sellingPriceCzk,
    deliveryLeadTime: OWN_STOCK_AVAILABILITY,
    imageUrl: item.images[0] ?? null,
    fromStock: true,
  };
}

export function offerToPreviewPart(offer: PublicOffer, index: number): PreviewPart {
  return {
    id: `nabidka-${index}-${compactOem(offer.oemNumber)}-${offer.condition}-${offer.originKind}`,
    title: offer.titleCs,
    condition: offer.condition,
    originKind: offer.originKind,
    conditionLabel: offer.conditionLabel,
    originLabel: offer.originLabel,
    conditionDetail: offer.conditionDetail,
    oemNumber: offer.oemNumber,
    priceCzk: offer.sellingPriceCzk,
    deliveryLeadTime: offer.deliveryLeadTime,
    imageUrl: offer.images.find((image) => image.startsWith("/") && !image.startsWith("//")) ?? null,
    fromStock: offer.deliveryLeadTime === OWN_STOCK_AVAILABILITY,
  };
}
