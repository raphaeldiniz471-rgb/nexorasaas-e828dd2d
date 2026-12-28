import { describe, it, expect } from "vitest";
import { renderTabbedApp, navIcon } from "../prompt-tabs";
const tabs = (t: string[]) => [{ title: "Início", lines: ["Corte - R$ 45,00", "Barba - R$ 30,00"] }, ...t.map((title) => ({ title, lines: [] }))];
describe("apps de serviço: correções universais", () => {
  it("histórico lê agendamentos e pedidos do aparelho", () => {
    const h = renderTabbedApp("X", "Aplicativo da barbearia X", tabs(["Histórico", "Perfil"]));
    expect(h).toContain('data-hx="1"');
    expect(h).toContain("nx-agenda");
    expect(h).toContain("nx-orders");
  });
  it("perfil mostra cartão com avatar e contadores", () => {
    const h = renderTabbedApp("X", "Aplicativo da barbearia X", tabs(["Perfil"]));
    expect(h).toContain('data-pf="1"');
    expect(h).toContain("nx-pfc1");
  });
  it("urgência abre a Home com socorro", () => {
    const h = renderTabbedApp("Roda", "Aplicativo da borracharia Roda Firme, socorro 24h, WhatsApp (11) 98888-7777", tabs(["Socorro", "Perfil"]));
    expect(h.indexOf("sosx")).toBeGreaterThan(0);
    expect(h.indexOf("sosx")).toBeLessThan(h.indexOf('class="qr"'));
  });
  it("abas diferentes ganham ícones diferentes", () => {
    const set = new Set(["Socorro", "Histórico", "Agenda", "Serviços", "Oficina", "Galeria"].map((t) => navIcon(t, 1)));
    expect(set.size).toBe(6);
  });
  it("foto casa por nome parcial", () => {
    const h = renderTabbedApp("X", "Aplicativo da barbearia X", [{ title: "Início", lines: ["Troca de Óleo Sintético 5W30 - R$ 180,00"] }, { title: "Perfil", lines: [] }], null, { "Troca de Óleo": "https://x.com/o.jpg" });
    expect(h).toContain("https://x.com/o.jpg");
  });
  it("scripts gerados são JS válido", () => {
    const h = renderTabbedApp("X", "Aplicativo da barbearia X", tabs(["Histórico", "Perfil"]));
    for (const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g)) expect(() => new Function(m[1])).not.toThrow();
  });
});
