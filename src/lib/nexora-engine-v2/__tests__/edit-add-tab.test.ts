import { describe, it, expect } from "vitest";
import { editV2 } from "../editor";
import { renderTabbedApp, extractDeclaredTabs } from "../prompt-tabs";
const p = "Barbearia X\nAbas: Início, Serviços\nServiços:\nCorte - R$ 40,00\nBarba - R$ 30,00";
describe("editor adiciona aba", () => {
  it("cria aba Galeria com itens", () => {
    const html = renderTabbedApp("Barbearia X", p, extractDeclaredTabs(p));
    const r = editV2(html, "crie uma aba Galeria com: Antes e depois, Cortes famosos");
    expect(r.changes[0]).toContain('Aba "Galeria" criada com 2');
    expect(r.html).toContain('<h2>Galeria</h2>');
    expect(r.html).toMatch(/data-t="\d+">Galeria<\/button><\/nav>/);
  });
});
