import { describe, it, expect } from "vitest";
import { runEngineV2 } from "../index";
const base = { appName: "GymLog", nature: "digital", kind: "other", theme: { mode: "dark", colors: ["#0b0e14", "#f97316"] }, heroScene: "", tabs: [], allow: { routine: false, whatsapp: false, route: false, call: false, prices: false } } as const;
describe("campos da IA servem a qualquer app", () => {
  it("treino: formulário nasce com os campos lidos pela IA", () => {
    const r = runEngineV2({ prompt: "App para registrar meus treinos de musculação com carga e repetições", projectName: "Novo projeto", architect: { ...base, fields: [{ label: "Exercício", type: "text", options: [] }, { label: "Carga kg", type: "number", options: [] }, { label: "Repetições", type: "number", options: [] }], categories: ["Peito", "Costas", "Pernas"] } } as never);
    expect(r.ok).toBe(true);
    expect(r.stages).toContain("app:chameleon-ai");
    expect((r as { html: string }).html).toContain("Carga kg");
    expect((r as { html: string }).html).toContain("Pernas");
  });
  it("estágio com opções vira seleção com essas opções", () => {
    const r = runEngineV2({ prompt: "App para organizar meus leads", projectName: "Novo projeto", architect: { ...base, appName: "LeadBox", fields: [{ label: "Nome", type: "text", options: [] }, { label: "Estágio", type: "select", options: ["Novo", "Fechado"] }], categories: ["Quente", "Frio"] } } as never);
    expect((r as { html: string }).html).toContain('"options":["Novo","Fechado"]');
  });
});
