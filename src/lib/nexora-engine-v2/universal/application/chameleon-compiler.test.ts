import { describe, expect, it } from "vitest";
import { buildUniversalIR } from "../../ir/builder";
import type { UniversalIR } from "../../ir/schema";
import type { UniversalContract } from "../../universal-engine";

const BASE_PROMPT = "Crie um aplicativo chamado Nexora de organização pessoal.";
const baseIR = buildUniversalIR({ prompt: BASE_PROMPT, brand: "Nexora" });
const irFor = (application: unknown, lane: string): UniversalIR => ({
  ...baseIR,
  meta: { ...baseIR.meta, intentLane: lane as typeof baseIR.meta.intentLane, primaryKind: "application" },
  application,
} as unknown as UniversalIR);
const contractFor = (ir: UniversalIR): UniversalContract => ({
  lane: ir.meta.intentLane,
  kind: ir.meta.primaryKind,
  families: [...new Set(ir.modules.map((module) => module.block))],
  capabilities: ir.capabilities.resolved,
  serverEnforced: ir.capabilities.serverEnforced,
  unmet: ir.capabilities.unmetConditions.map((item) => item.capability + ": " + item.reason),
});
import { compileUniversalChameleon, isChameleonApplication } from "./chameleon-compiler";

const collection = () => ({
  noun: "Nota", plural: "Notas", icon: "note", color: "#2563eb",
  categories: ["Pessoal", "Trabalho"],
  fields: [
    { key: "title", label: "Título", type: "text" },
    { key: "amount", label: "Valor", type: "money" },
  ],
  tabs: ["Notas", "Categorias", "Favoritos", "Perfil"],
  samples: [{ title: "Amostra fiel", amount: "25" }],
  tools: [{ id: "counter", label: "Contador" }],
});

const chameleonApplication = (brand = "Coleção Viva") => ({
  lane: "chameleon", brand, tagline: "Coleção declarada", accentColor: "#2468ac", collection: collection(),
});
describe("Universal Chameleon Compiler — 3.6.3.6", () => {
  it("compila a coleção do IR e converte money para number", () => {
    const ir = irFor(chameleonApplication(), "chameleon");
    expect(isChameleonApplication(ir)).toBe(true);
    const result = compileUniversalChameleon(ir, { prompt: BASE_PROMPT }, contractFor(ir));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.stages).toEqual(["universal:ir", "universal:application", "universal:chameleon", "gate"]);
    expect(result.html).toContain("Coleção Viva");
    expect(result.html).toContain("Coleção declarada");
    expect(result.html).toContain("entry:cham:");
    expect(result.html).toContain('"type":"number"');
    expect(result.html).toContain("Amostra fiel");
  });

  it("falha fechada para outra lane", () => {
    const wrong = irFor({ ...chameleonApplication(), lane: "screens" }, "screens");
    expect(isChameleonApplication(wrong)).toBe(false);
    expect(compileUniversalChameleon(wrong, { prompt: BASE_PROMPT }, contractFor(wrong))).toMatchObject({
      ok: false, reason: "INVALID_CHAMELEON_CONTRACT", stages: ["universal:ir"],
    });
  });

  it("rejeita LEAK e não compila outras lanes", () => {
    const leaking = irFor(chameleonApplication("briefing"), "chameleon");
    expect(compileUniversalChameleon(leaking, { prompt: BASE_PROMPT }, contractFor(leaking))).toMatchObject({
      ok: false, reason: "LEAK", stages: ["universal:ir", "universal:application", "universal:chameleon"],
    });
    const other = irFor({ lane: "media" }, "media");
    expect(isChameleonApplication(other)).toBe(false);
    expect(compileUniversalChameleon(other, { prompt: BASE_PROMPT }, contractFor(other)).ok).toBe(false);
  });
});
