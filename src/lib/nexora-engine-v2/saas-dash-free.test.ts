import { describe, it, expect } from "vitest";
import { sanitizeSaasTemplates } from "./shell";
describe("painel livre da IA", () => {
  it("mantém HTML longo e SVG decorativo, remove script/eventos", () => {
    const svg = '<svg viewBox="0 0 10 10" onload="x()"><defs><linearGradient id="g"><stop offset="0" stop-color="#0a8"/></linearGradient></defs><path d="M0 0L10 10" fill="url(#g)"/><script>alert(1)</script></svg>';
    const dash = '<section class="x-dash">' + "<div class=\"x-card\">x</div>".repeat(150) + svg + "{{kpis}}</section>";
    const o = sanitizeSaasTemplates({ dash });
    expect(o["dash"]).toContain("<path");
    expect(o["dash"]).toContain("{{kpis}}");
    expect(o["dash"]).not.toContain("onload");
    expect(o["dash"]).not.toContain("alert");
  });
});
