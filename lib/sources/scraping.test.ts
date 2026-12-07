import { describe, expect, it } from "vitest";
import { enqueueScrapingJob, isScrapingEnabled } from "./scraping";

describe("SCRAPING_ENABLED", () => {
  it("v1 frontu nespustí, dokud není výslovně zapnutá", () => {
    expect(isScrapingEnabled({})).toBe(false);
    expect(isScrapingEnabled({ SCRAPING_ENABLED: "0" })).toBe(false);
    expect(isScrapingEnabled({ SCRAPING_ENABLED: "false" })).toBe(false);
    expect(isScrapingEnabled({ SCRAPING_ENABLED: "no" })).toBe(false);
    expect(isScrapingEnabled({ SCRAPING_ENABLED: "1" })).toBe(true);
    expect(isScrapingEnabled({ SCRAPING_ENABLED: "true" })).toBe(true);
    expect(isScrapingEnabled({ SCRAPING_ENABLED: "yes" })).toBe(true);
  });

  it("při vypnutí nevolá binding fronty", async () => {
    let sent = 0;
    const binding = {
      async send() {
        sent += 1;
      },
    };
    const job = { oem: "1K0615301", source: "allegro" };
    expect((await enqueueScrapingJob(binding, job, { SCRAPING_ENABLED: "0" })).accepted).toBe(false);
    expect((await enqueueScrapingJob(binding, job, {})).accepted).toBe(false);
    expect((await enqueueScrapingJob(null, job, { SCRAPING_ENABLED: "1" })).accepted).toBe(false);
    expect(sent).toBe(0);
    expect((await enqueueScrapingJob(binding, { oem: "1k0 615.301", source: "allegro" }, { SCRAPING_ENABLED: "1" })).accepted).toBe(true);
    expect(sent).toBe(1);
  });
});
