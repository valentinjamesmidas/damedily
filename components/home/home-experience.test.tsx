/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HomeExperience } from "@/components/home/home-experience";
import { DILOBOT_SPEC_MISSING, DILOBOT_UNAVAILABLE } from "@/components/home/dilobot-panel";
import { EMPTY_OEM, ERROR_OEM, FIXTURE_OEM } from "@/lib/preview/fixtures";
import type { PublicStockItem } from "@/lib/inventory/public";

const stock: PublicStockItem = {
  id: "cely-sklad",
  titleCs: "Úplně jiná položka skladu",
  oemNumber: "ZZZ999",
  partCategory: "Motor",
  vehicleCompatibility: [],
  tireSpecs: null,
  sellingPriceCzk: 100,
  stockQuantity: 4,
  placementType: "permanent_offer",
  images: [],
  partCondition: "novy",
  originKind: "oem",
  conditionDetail: "Nový.",
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderHome(photoSearch = true) {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  render(<HomeExperience items={[stock]} dilobotLive={false} fixtures photoSearch={photoSearch} />);
  return fetchMock;
}

describe("náhled úvodu", () => {
  it("z kategorie a OEM ukáže dvě karty a celý sklad ne", async () => {
    const user = userEvent.setup();
    const fetchMock = renderHome();
    await user.click(screen.getByRole("button", { name: "Brzdy" }));
    await user.type(screen.getByLabelText("OEM číslo"), FIXTURE_OEM);
    await user.click(screen.getByRole("button", { name: "Hledat díl" }));
    expect(await screen.findByTestId("karta-pouzity")).toBeTruthy();
    expect(screen.getByTestId("karta-aftermarket")).toBeTruthy();
    expect(screen.getAllByTestId("offer-card")).toHaveLength(2);
    expect(screen.queryByText("Úplně jiná položka skladu")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Akční nabídka" })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("bez kategorie hledání nespustí, prázdné OEM a chyba mají vlastní stav", async () => {
    const user = userEvent.setup();
    renderHome();
    await user.click(screen.getByRole("button", { name: "Hledat díl" }));
    expect(screen.getByRole("alert").textContent).toBe("Nejdřív vyberte kategorii.");

    await user.click(screen.getByRole("button", { name: "Brzdy" }));
    await user.type(screen.getByLabelText("OEM číslo"), EMPTY_OEM);
    await user.click(screen.getByRole("button", { name: "Hledat díl" }));
    expect(await screen.findByTestId("stav-prazdno")).toBeTruthy();
    expect(screen.queryAllByTestId("offer-card")).toHaveLength(0);

    await user.clear(screen.getByLabelText("OEM číslo"));
    await user.type(screen.getByLabelText("OEM číslo"), ERROR_OEM);
    await user.click(screen.getByRole("button", { name: "Hledat díl" }));
    expect(await screen.findByTestId("stav-chyba")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Zkusit znovu" })).toBeTruthy();
    expect(screen.queryAllByTestId("offer-card")).toHaveLength(0);
  });

  it("Dílobot bez klíče neodpoví přes síť a fotka zůstane ve stavu připravujeme", async () => {
    const user = userEvent.setup();
    const fetchMock = renderHome(true);
    expect(screen.getByRole("heading", { name: "Hledání podle fotky" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Přední brzdové kotouče" }));
    expect(await screen.findAllByText(DILOBOT_UNAVAILABLE)).not.toHaveLength(0);
    const file = new File([new Uint8Array([1, 2, 3])], "stitek.png", { type: "image/png" });
    await user.upload(screen.getByLabelText("Fotka dílu nebo štítku"), file);
    expect(screen.getByTestId("foto-pripravujeme").textContent).toContain("Připravujeme.");
    expect(screen.getByTestId("foto-pripravujeme").textContent).toContain("stitek.png");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("když Dílobot nepředá OEM, hláška je ve formuláři i v chatu", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/dilobot/turn")) {
        return new Response(JSON.stringify({ readyForSearch: true, specification: null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('data: {"type":"text","text":"Potřebuji upřesnit."}\n\n'));
          controller.close();
        },
      });
      return new Response(stream, { status: 200, headers: { "Content-Type": "text/event-stream" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<HomeExperience items={[]} dilobotLive fixtures={false} photoSearch={false} />);
    await user.type(screen.getByLabelText("Zpráva Dílobotovi"), "Kotouče");
    await user.click(screen.getByRole("button", { name: "Odeslat" }));
    const hits = await screen.findAllByText(DILOBOT_SPEC_MISSING);
    expect(hits.length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole("alert").textContent).toBe(DILOBOT_SPEC_MISSING);
  });

  it("bez flagu fotku neukáže", () => {
    renderHome(false);
    expect(screen.queryByRole("heading", { name: "Hledání podle fotky" })).toBeNull();
  });
});
