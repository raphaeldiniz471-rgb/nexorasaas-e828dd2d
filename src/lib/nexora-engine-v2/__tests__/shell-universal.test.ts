import { describe, it, expect } from "vitest";
import { applyThemeCss, collectSelectors } from "../shell";
const html = `<html><head><style>.it{a:b}.it .p{}.nav{}.pill{}</style></head><body></body></html>`;
describe("casca universal", () => {
  it("aplica CSS válido e blinda a navegação", () => {
    const sel = collectSelectors(html);
    const css = `.it{background:#111;border-radius:16px;padding:16px;box-shadow:0 8px 24px rgba(0,0,0,.3)}.pill{border-radius:99px;padding:4px 8px}.nav{display:none;background:#000}.p{font-weight:800;letter-spacing:-.02em;color:#fff;transition:all .15s}`;
    const r = applyThemeCss(html, css, sel);
    expect(r.applied).toBe(true);
    expect(r.html).not.toMatch(/\.nav\{display:none/);
  });
  it("sem CSS mantém visual nativo", () => {
    expect(applyThemeCss(html, null, []).applied).toBe(false);
  });
});
