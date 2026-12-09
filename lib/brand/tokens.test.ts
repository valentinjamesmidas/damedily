import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function channel(value: number): number {
  const ratio = value / 255;
  return ratio <= 0.04045 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const raw = hex.replace("#", "");
  const red = channel(Number.parseInt(raw.slice(0, 2), 16));
  const green = channel(Number.parseInt(raw.slice(2, 4), 16));
  const blue = channel(Number.parseInt(raw.slice(4, 6), 16));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function token(name: string): string {
  const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
  const match = css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match?.[1]) throw new Error(`V theme chybí ${name}`);
  return match[1].toLowerCase();
}

describe("design tokeny z loga", () => {
  it("drží barvy značky a CTA, které splní WCAG AA", () => {
    const background = token("--background");
    const primary = token("--primary");
    const accent = token("--accent");
    const cta = token("--cta");
    const ctaText = token("--cta-foreground");
    const ctaHover = token("--cta-hover");
    const muted = token("--muted");

    expect(background).toBe("#ffffff");
    expect(primary).toBe("#1f2d3d");
    expect(token("--foreground")).toBe("#1f2d3d");
    expect(accent).toBe("#ff5a0a");
    expect(cta).toBe("#c2410c");
    expect(ctaText).toBe("#ffffff");
    expect(ctaHover).toBe("#9a3412");
    expect(muted).toBe("#526272");

    expect(contrast(primary, background).toFixed(2)).toBe("13.99");
    expect(contrast(accent, background).toFixed(2)).toBe("3.13");
    expect(contrast(primary, accent).toFixed(2)).toBe("4.48");
    expect(contrast(ctaText, cta).toFixed(2)).toBe("5.18");
    expect(contrast(cta, background).toFixed(2)).toBe("5.18");
    expect(contrast(ctaText, ctaHover).toFixed(2)).toBe("7.31");
    expect(contrast(muted, background).toFixed(2)).toBe("6.27");
    expect(contrast(cta, token("--surface")).toFixed(2)).toBe("4.78");

    expect(contrast(accent, background)).toBeLessThan(4.5);
    expect(contrast(accent, background)).toBeGreaterThanOrEqual(3);
    expect(contrast(ctaText, cta)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(primary, background)).toBeGreaterThanOrEqual(7);
    expect(contrast(muted, background)).toBeGreaterThanOrEqual(4.5);
  });
});
