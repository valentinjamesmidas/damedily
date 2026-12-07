import type { PublicStockItem } from "@/lib/inventory/public";
import { oemEqual } from "@/lib/search/oem";
import { readOfferEvent, readStreamError, takeSseEvents } from "@/lib/search/public-offer";
import { fixtureResult } from "@/lib/preview/fixtures";
import { offerToPreviewPart, resultFromParts, stockToPreviewPart, type PreviewResult } from "@/lib/preview/pair";

export const PREVIEW_SEARCH_FAILED = "Hledání se nepodařilo dokončit.";
export const PREVIEW_SEARCH_INTERRUPTED = "Hledání se přerušilo. Zkuste to znovu.";
export const PREVIEW_SEARCH_UNAVAILABLE = "Hledání teď nejde spustit.";

export type PreviewSearchInput = {
  category: string;
  oemNumber: string;
  fixtures: boolean;
  stock: readonly PublicStockItem[];
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
};

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function matchingStock(items: readonly PublicStockItem[], category: string, oemNumber: string) {
  const wanted = category.trim().toLocaleLowerCase("cs-CZ");
  return items.flatMap((item) => {
    if (item.partCategory.trim().toLocaleLowerCase("cs-CZ") !== wanted) return [];
    if (!oemEqual(item.oemNumber, oemNumber)) return [];
    const part = stockToPreviewPart(item);
    return part ? [part] : [];
  });
}

async function readSse(response: Response, signal?: AbortSignal): Promise<unknown[]> {
  if (!response.body) return [];
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const events: unknown[] = [];
  for (;;) {
    if (signal?.aborted) throw new DOMException("Přerušeno", "AbortError");
    const chunk = await reader.read();
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    const parsed = takeSseEvents(buffer);
    buffer = parsed.rest;
    events.push(...parsed.events);
  }
  return events;
}

/**
 * Dvojice pro náhled. S flagem fixture nevolá síť.
 * Bez flagu spojí vlastní sklad nahraný na stránce a existující stream hledání.
 */
export async function runPreviewSearch(input: PreviewSearchInput): Promise<PreviewResult> {
  const category = input.category.trim();
  const oemNumber = input.oemNumber.trim();
  if (input.fixtures) return fixtureResult(category, oemNumber);
  if (input.signal?.aborted) throw new DOMException("Přerušeno", "AbortError");

  const stock = matchingStock(input.stock, category, oemNumber);
  const fetchImpl = input.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl("/api/search/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        oemNumber,
        vehicle: null,
        category,
        rawQuery: null,
        queryType: "catalog",
      }),
      signal: input.signal,
    });
  } catch (error) {
    if (isAbort(error)) throw error;
    return { status: "error", message: PREVIEW_SEARCH_INTERRUPTED };
  }

  if (!response.ok || !response.body) return { status: "error", message: PREVIEW_SEARCH_UNAVAILABLE };

  let events: unknown[];
  try {
    events = await readSse(response, input.signal);
  } catch (error) {
    if (isAbort(error)) throw error;
    return { status: "error", message: PREVIEW_SEARCH_INTERRUPTED };
  }

  const offers = [];
  for (const event of events) {
    const failure = readStreamError(event);
    if (failure) return { status: "error", message: failure || PREVIEW_SEARCH_FAILED };
    const offer = readOfferEvent(event);
    if (offer) offers.push(offerToPreviewPart(offer.offer, offers.length));
  }
  return resultFromParts([...stock, ...offers]);
}
