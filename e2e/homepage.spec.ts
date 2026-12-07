import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { EMPTY_OEM, ERROR_OEM, FIXTURE_OEM } from "../lib/preview/fixtures";

mkdirSync("docs/screenshots", { recursive: true });

async function shot(page: Page, name: string) {
  if (process.env.SHOTS !== "1") return;
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });
  await page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: true });
}

async function search(page: Page, oem: string) {
  await page.getByRole("button", { name: "Brzdy" }).click();
  await page.getByLabel("OEM číslo").fill(oem);
  await page.getByRole("button", { name: "Hledat díl" }).click();
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("kategorie a OEM ukážou použitý díl a aftermarket", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Nejdřív kategorie, potom OEM." })).toBeVisible();
  await expect(page.getByRole("img", { name: "DámeDíly.cz" })).toBeVisible();
  const logo = await page.getByRole("link", { name: "DámeDíly.cz" }).boundingBox();
  expect(logo && logo.width).toBeGreaterThan(80);
  expect(logo && logo.height).toBeGreaterThan(24);
  await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute("href", /.+/);
  await search(page, FIXTURE_OEM);
  await expect(page.getByTestId("karta-pouzity")).toBeVisible();
  await expect(page.getByTestId("karta-aftermarket")).toBeVisible();
  await expect(page.getByTestId("offer-card")).toHaveCount(2);
  await expect(page.getByText("Použitý · OEM").first()).toBeVisible();
  await expect(page.getByText("Nový · Druhovýroba").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Akční nabídka" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Stálá nabídka" })).toHaveCount(0);
  await shot(page, "desktop-kategorie-oem");

  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.getByTestId("karta-pouzity")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await shot(page, "mobil-360-kategorie-oem");
  expect(requests.some((url) => url.includes("/api/dilobot") || url.includes("api.x.ai"))).toBe(false);
});

test("prázdné OEM nemá karty", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await search(page, EMPTY_OEM);
  await expect(page.getByTestId("stav-prazdno")).toBeVisible();
  await expect(page.getByTestId("offer-card")).toHaveCount(0);
  await shot(page, "desktop-prazdno");
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.getByTestId("stav-prazdno")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await shot(page, "mobil-360-prazdno");
});

test("chybné OEM ukáže chybu a zkusit znovu", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await search(page, ERROR_OEM);
  await expect(page.getByTestId("stav-chyba")).toBeVisible();
  await expect(page.getByRole("button", { name: "Zkusit znovu" })).toBeVisible();
  await expect(page.getByTestId("offer-card")).toHaveCount(0);
  await shot(page, "desktop-chyba");
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.getByTestId("stav-chyba")).toBeVisible();
  await shot(page, "mobil-360-chyba");
});

test("Dílobot a fotka jsou jen náhled a nic nevolají", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByLabel("Zpráva Dílobotovi").fill("Potřebuji kotouče");
  await page.getByRole("button", { name: "Odeslat" }).click();
  await expect(page.getByText("Dílobot teď není dostupný, vyberte kategorii a zadejte OEM.").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hledání podle fotky" })).toBeVisible();
  await expect(page.getByTestId("foto-pripravujeme")).toContainText("Připravujeme.");
  await page.getByLabel("Fotka dílu nebo štítku").setInputFiles("public/brand/logo-small.png");
  await expect(page.getByTestId("foto-pripravujeme")).toContainText("logo-small.png");
  expect(requests.some((url) => url.includes("/api/dilobot") || url.includes("/api/vision") || url.includes("api.x.ai"))).toBe(false);
  await page.evaluate(() => {
    const header = document.querySelector("header");
    if (header instanceof HTMLElement) header.style.position = "static";
    window.scrollTo(0, 0);
  });
  await shot(page, "mobil-360-dilobot");
});

test("admin bez přihlášení přesměruje a sklad neukáže", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/prihlaseni/);
  await expect(page.getByRole("heading", { name: "Přihlášení do administrace" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expect(page.getByRole("button", { name: "Poslat přihlašovací odkaz" })).toBeVisible();
  await expect(page.getByText("Nákupní cena", { exact: true })).toHaveCount(0);
});

test("chráněné API admina bez přihlášení neotevře", async ({ request }) => {
  const response = await request.post("/api/admin/vision", {
    data: { mediaType: "image/jpeg", data: "aaaa" },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(307);
  expect(response.headers().location ?? "").toContain("/admin/prihlaseni");
});
