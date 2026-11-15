import { describe, it, expect } from "vitest";
import { nativePlan, composeHome } from "./plan-native";
const f = [{ key: "name", label: "Nome", type: "text" }];
const sig = (p: string, tabs: string[]) => JSON.stringify(nativePlan({ tabs, fields: f, prompt: p }).screens.map((s) => s.blocks.map((b) => b.type + ":" + b.variant)));
describe("Etapa 2 — composição dinâmica", () => {
  it("apps do mesmo nicho com prompts diferentes não saem com a mesma tela", () => {
    const ps = ["Barbearia Navalha com agendamento", "Barbearia Rei do Corte, galeria de cortes", "Barbearia Vintage com promoções", "Barbearia Urbana metas de fidelidade", "Barbearia Bigode relatório"];
    const set = new Set(ps.map((p) => sig(p, ["Início", "Serviços", "Explorar", "Perfil"])));
    expect(set.size).toBeGreaterThanOrEqual(4);
  });
  it("mesma entrada gera sempre a mesma tela", () => {
    expect(sig("Oficina X", ["Início", "Mais"])).toBe(sig("Oficina X", ["Início", "Mais"]));
  });
  it("herói fica no topo e split mantém suas 2 peças logo depois", () => {
    const base: any = [{ type: "hero", variant: "photo" }, { type: "composite", variant: "macros" }, { type: "split", variant: "tool-pair" }, { type: "hydro", variant: "glass" }, { type: "streak", variant: "week" }, { type: "timeline", variant: "rich" }];
    for (const p of ["a", "b", "c", "d", "e", "f"]) {
      const o = composeHome(base, { tabs: ["x"], fields: [], prompt: p, hasPhotos: true });
      expect(o[0].type).toBe("hero");
      const i = o.findIndex((b) => b.type === "split");
      expect(o.slice(i + 1, i + 3).map((b) => b.type).sort()).toEqual(["hydro", "streak"]);
    }
  });
  it("verbos do prompt acrescentam blocos: agendar vira agenda", () => {
    const o = nativePlan({ tabs: ["Início"], fields: f, prompt: "app para agendar horário" });
    expect(o.screens[0].blocks.some((b) => b.type === "agenda")).toBe(true);
  });
  it("aba Serviços vira cartões, Galeria vira fotos", () => {
    const o = nativePlan({ tabs: ["Início", "Serviços", "Galeria"], fields: f, prompt: "x" });
    expect(o.screens[1].blocks[0].type).toBe("cards");
    expect(o.screens[2].blocks[0].type).toBe("carousel");
  });
});
