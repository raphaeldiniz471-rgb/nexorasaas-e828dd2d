import { describe, it, expect } from "vitest";
import { normalizeArchitectSpec } from "../architect/spec";

const P = 'Aplicativo QuickNotes para anotações. Tema escuro (#0b0b0d), âmbar (#f59e0b). Aba "Minhas Notas": Lista de Compras — Café especial';
const raw = { appName: "QuickNotes", nature: "digital", kind: "notes", theme: { mode: "dark", colors: ["#0b0b0d", "#f59e0b", "roxo"] }, heroScene: "desk", tabs: [{ name: "Minhas Notas", purpose: "x", functions: ["busca"], behavior: "", design: "" }], allow: { routine: false, whatsapp: true, route: true, call: true, prices: true } };

describe("Agente Arquiteto — ficha técnica", () => {
  it("bloqueia WhatsApp, Rota, Ligar e preços sem dado real no prompt", () => {
    const s = normalizeArchitectSpec(raw, P)!;
    expect(s.allow).toEqual({ routine: false, whatsapp: false, route: false, call: false, prices: false });
  });
  it("aceita só cores hex válidas", () => {
    expect(normalizeArchitectSpec(raw, P)!.theme.colors).toEqual(["#0b0b0d", "#f59e0b"]);
  });
  it("rota só para negócio físico com endereço", () => {
    const s = normalizeArchitectSpec({ ...raw, nature: "business" }, P + " Rua Augusta 100");
    expect(s!.allow.route).toBe(true);
  });
  it("resposta inválida vira null", () => {
    expect(normalizeArchitectSpec(null, P)).toBeNull();
  });
});
