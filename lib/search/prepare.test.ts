import { describe, expect, it } from "vitest";

import { TtlCache } from "@/lib/search/cache";
import { ImageLinkStore } from "@/lib/search/images";
import { createListingTranslator, prepareListings } from "@/lib/search/prepare";
import type { SupplierListing } from "@/lib/search/types";
import type { XaiClient } from "@/lib/xai-grok";

const listing: SupplierListing = {
  sourcePlatform: "ovoko",
  externalId: "1",
  sourceUrl: "https://cdn.example/item",
  title: "Front brake disc",
  description: "Used, light wear.",
  oemNumber: "1K0615301",
  condition: "pouzity",
  conditionDetail: null,
  originKind: null,
  price: 40,
  currency: "EUR",
  imageUrls: [],
  supplierLeadTime: null,
  category: null,
};

describe("překlad inzerátu", () => {
  it("úspěšný překlad uloží a podruhé model nevolá", async () => {
    let calls = 0;
    const client = {
      async chatJson() {
        calls += 1;
        return {
          titleCs: "Přední brzdový kotouč",
          descriptionCs: "Použitý, lehké opotřebení.",
          condition: null,
          conditionDetail: null,
          originKind: null,
          oemNumber: null,
        };
      },
    } as unknown as XaiClient;
    const translate = createListingTranslator(client, new TtlCache(() => 1_000), 5_000);
    const first = await translate(listing);
    const second = await translate(listing);
    expect(first?.titleCs).toBe("Přední brzdový kotouč");
    expect(second?.titleCs).toBe(first?.titleCs);
    expect(calls).toBe(1);
  });

  it("selhání modelu neukládá, aby šel překlad zkusit znovu", async () => {
    let calls = 0;
    const client = {
      async chatJson() {
        calls += 1;
        throw new Error("402");
      },
    } as unknown as XaiClient;
    const translate = createListingTranslator(client, new TtlCache());
    expect(await translate(listing)).toBeNull();
    expect(await translate(listing)).toBeNull();
    expect(calls).toBe(2);
  });
});

describe("fotky nabídky na Workers", () => {
  it("bez připnutí DNS dá kartě /placeholder-dil.svg a cizí adresu nepublikuje", async () => {
    const previous = process.env.IMAGE_PROXY_PIN_DNS;
    process.env.IMAGE_PROXY_PIN_DNS = "0";
    try {
      let published = 0;
      const images = new ImageLinkStore();
      const original = images.publish.bind(images);
      images.publish = (url) => {
        published += 1;
        return original(url);
      };
      const prepared = await prepareListings({
        listings: [{ ...listing, currency: "CZK", price: 2100, imageUrls: ["https://cdn.example/a.jpg"] }],
        rates: null,
        translate: async () => null,
        images,
      });
      expect(prepared).toHaveLength(1);
      expect(prepared[0]?.offer.images).toEqual(["/placeholder-dil.svg"]);
      expect(published).toBe(0);

      const local = await prepareListings({
        listings: [{ ...listing, currency: "CZK", price: 2100, imageUrls: ["/sklad/a.jpg", "https://cdn.example/a.jpg"] }],
        rates: null,
        translate: async () => null,
        images,
      });
      expect(local[0]?.offer.images).toEqual(["/sklad/a.jpg"]);
      expect(published).toBe(0);
    } finally {
      if (previous === undefined) delete process.env.IMAGE_PROXY_PIN_DNS;
      else process.env.IMAGE_PROXY_PIN_DNS = previous;
    }
  });
});