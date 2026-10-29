import { describe, it, expect } from "vitest";
import { sanitizeCards, applyShell } from "./shell";
describe("cartões livres", () => {
  it("aceita anatomia válida e troca só tokens do contrato", () => {
    const c = sanitizeCards({ water: '<article class="x-w"><h3>{{name}}</h3>{{bar}}<button data-act="water" onclick="x()">+</button>{{evil}}</article>' });
    expect(c.water).toContain('data-act="water"');
    expect(c.water).not.toContain("onclick");
    expect(c.water).not.toContain("evil");
  });
  it("descarta cartão sem a ação obrigatória ou com script", () => {
    const c = sanitizeCards({ dose: "<div>{{name}}</div>", task: '<div>{{name}}<script>alert(1)</script></div>' });
    expect(c.dose).toBeUndefined();
    expect(c.task).toBeUndefined();
  });
  it("injeta nx-cards no app", () => {
    const css = ":root{--ac:red}.m-card{border-radius:2px;padding:12px}.m-btn{color:red}.m-top{margin:0}".repeat(3);
    const r = applyShell('<html><head></head><body><div data-app="modular"></div><script>x</script></body></html>', { css, cards: { scale: "<section>{{name}}{{scale}}</section>" } });
    expect(r.cards).toBe(1);
    expect(r.html).toContain('id="nx-cards"');
  });
});
