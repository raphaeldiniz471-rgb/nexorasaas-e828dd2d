import { describe, it, expect } from "vitest";
import { renderTabbedApp } from "../prompt-tabs";
const tabs = [{ title: "Início", lines: ["Tradição em cada corte"] }, { title: "Serviços", lines: ["Corte Degradê - R$ 65,00", "Barba Navalha - R$ 45,00"] }, { title: "Barbeiros", lines: ["Marco: cortes clássicos"] }];
const imgs = { "Corte Degradê": "https://x.test/c.jpg", "Barba Navalha": "https://x.test/b.jpg", Marco: "https://x.test/m.jpg" };
describe("cards com foto", () => {
  it("serviço com foto vira miniatura e mantém a ação", () => {
    const h = renderTabbedApp("Don", "app barbearia", tabs, null, imgs);
    expect(h).toContain('class="ct" src="https://x.test/c.jpg"');
    expect(h).toContain('data-act="reserve"'); expect(h).toContain('>Agendar</button>');
    expect(h).toMatch(/class="(bt|hk|he)"/);
    expect(h).toContain("k-car");
  });
  it("sem fotos mantém o monograma", () => {
    const h = renderTabbedApp("Don", "app barbearia", tabs);
    expect(h).not.toContain('class="ct"');
    expect(h).toContain('class="ic"');
    expect(h).not.toContain('class="bt"');
  });
});
