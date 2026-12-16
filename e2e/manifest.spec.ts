import { expect, test, type APIRequestContext } from "@playwright/test";

type ManifestIcon = {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
};

function pngDimensions(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect(bytes.subarray(12, 16).toString("ascii")).toBe("IHDR");
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  };
}

async function expectPng(request: APIRequestContext, url: string, width: number, height: number) {
  const response = await request.get(url);
  expect(response.status(), url).toBe(200);
  expect(response.headers()["content-type"] ?? "", url).toContain("image/png");
  expect(pngDimensions(await response.body()), url).toEqual({ width, height });
}

test("webový manifest a ikony mají deklarované rozměry", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.status()).toBe(200);
  const manifest = await response.json();

  expect(manifest.name).toBe("Dáme Díly");
  expect(manifest.short_name).toBe("Dáme Díly");
  expect(manifest.start_url).toBe("/");
  expect(manifest.display).toBe("standalone");
  expect(manifest.theme_color).toBe("#1e293b");
  expect(manifest.background_color).toBe("#f8fafc");

  const icons = manifest.icons as ManifestIcon[];
  expect(Array.isArray(icons)).toBe(true);

  const icon192 = icons.find((icon) => icon.sizes === "192x192" && icon.purpose === "any");
  const icon512 = icons.find((icon) => icon.sizes === "512x512" && icon.purpose === "any");
  const maskable = icons.find((icon) => icon.sizes === "512x512" && icon.purpose === "maskable");
  expect(icon192?.type).toBe("image/png");
  expect(icon512?.type).toBe("image/png");
  expect(maskable?.type).toBe("image/png");

  for (const icon of icons) {
    const [width, height] = icon.sizes.split("x").map((part) => Number(part));
    expect(width, icon.src).toBeGreaterThan(0);
    expect(height, icon.src).toBeGreaterThan(0);
    await expectPng(request, icon.src, width, height);
  }

  await expectPng(request, "/apple-icon.png", 180, 180);
});
