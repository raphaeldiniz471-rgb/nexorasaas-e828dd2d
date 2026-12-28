import { describe, expect, it } from "vitest";
import { assignSplitOrientation, auditLayoutHtml } from "../layout";
import { applyResponsiveComposition } from "../../site-responsive-composition";

const split = (k: string) =>
  `<section data-section="${k}" class="nx-block nx-split"><div class="nx-wrap nx-grid2"><div class="nx-col"><h2>${k}</h2><p>texto curto do bloco</p></div><figure class="nx-figure"><img src="/a.jpg" alt=""></figure></div></section>`;
const plain = (k: string) =>
  `<section data-section="${k}" data-nx-section-kind="${k}"><div class="nx-wrap"><h2>${k}</h2><article>a</article><article>b</article></div></section>`;
const page = (body: string) => `<html><head></head><body><main>${body}</main></body></html>`;
const orientations = (html: string) => [...html.matchAll(/data-nx-split="(normal|reversed)"/g)].map((m) => m[1]);

describe("layout canônico", () => {
  it("alternância conta só seções split", () => {
    expect(
      assignSplitOrientation([{ split: true }, { split: false }, { split: true }, { split: true }, { split: false }, { split: true }]),
    ).toEqual(["normal", null, "reversed", "normal", null, "reversed"]);
  });

  it("zigzag de 6 splits com não-splits intercalados", () => {
    const hero = `<section data-section="hero"><div class="nx-wrap"><h1>Marca</h1></div></section>`;
    const body = [hero, split("a"), split("b"), plain("services"), split("c"), split("d"), plain("pricing"), split("e"), split("f"), plain("contact")].join("");
    const out = applyResponsiveComposition(page(body));
    expect(orientations(out)).toEqual(["normal", "reversed", "normal", "reversed", "normal", "reversed"]);
    expect(auditLayoutHtml(out).issues).toEqual([]);
    expect(out).not.toMatch(/direction:\s*rtl|display:\s*contents/);
    expect(applyResponsiveComposition(out)).toBe(out);
  });
});
