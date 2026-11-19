import { describe, it, expect } from "vitest";
import { applyPolish, isValidShot, POLISH_ID } from "./critique";

describe("crítico visual", () => {
  it("aceita só imagem base64", () => {
    expect(isValidShot("data:image/jpeg;base64,AAAA")).toBe(true);
    expect(isValidShot("http://x/a.png")).toBe(false);
  });
  it("injeta polimento uma vez antes de </head>", () => {
    const a = applyPolish("<html><head></head><body></body></html>", ".x-card{border-radius:12px}");
    const b = applyPolish(a.html, ".x-card{padding:16px}");
    expect(b.applied).toBe(true);
    expect(b.html.split(`id="${POLISH_ID}"`).length - 1).toBe(1);
    expect(b.html).toContain("padding:16px");
  });
  it("sem CSS mantém o HTML", () => {
    expect(applyPolish("<p>x</p>", null)).toEqual({ html: "<p>x</p>", applied: false });
  });
});
