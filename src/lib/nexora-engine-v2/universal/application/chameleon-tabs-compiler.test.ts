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
import { compileUniversalChameleonTabs, isChameleonTabsApplication } from "./chameleon-tabs-compiler";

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

const chameleonTabsApplication = (brand = "Camaleão Abas") => ({
  lane: "chameleon-tabs", brand, tagline: "Abas soberanas", accentColor: "#2468ac",
  collection: collection(),
  declaredTabs: [
    { title: "Painel", lines: ["Resumo fiel"], icon: "home" },
    { title: "Registros", lines: ["Registro fiel"], icon: "list" },
  ],
});
describe("Universal Chameleon Tabs Compiler — 3.6.3.6", () => {
  it("compila a coleção e aplica as abas declaradas do IR", () => {
    const ir = irFor(chameleonTabsApplication(), "chameleon-tabs");
    expect(isChameleonTabsApplication(ir)).toBe(true);
    const result = compileUniversalChameleonTabs(ir, { prompt: BASE_PROMPT }, contractFor(ir));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.stages).toEqual(["universal:ir", "universal:application", "universal:chameleon-tabs", "gate"]);
    expect(result.html).toContain("Camaleão Abas");
    expect(result.html).toContain("Painel");
    expect(result.html).toContain("Registros");
    expect(result.html).toContain("Registro fiel");
    expect(result.html).toContain('"type":"number"');
  });

  it("falha fechada para lane incompatível ou menos de duas abas", () => {
    const ir = irFor(chameleonTabsApplication(), "chameleon-tabs");
    const wrong = irFor({ ...chameleonTabsApplication(), lane: "chameleon" }, "chameleon");
    expect(isChameleonTabsApplication(wrong)).toBe(false);
    expect(compileUniversalChameleonTabs(wrong, { prompt: BASE_PROMPT }, contractFor(wrong))).toMatchObject({
      ok: false, reason: "INVALID_CHAMELEON_TABS_CONTRACT", stages: ["universal:ir"],
    });
    const one = irFor({ ...chameleonTabsApplication(), declaredTabs: [chameleonTabsApplication().declaredTabs[0]] }, "chameleon-tabs");
    expect(compileUniversalChameleonTabs(one, { prompt: BASE_PROMPT }, contractFor(ir))).toMatchObject({
      ok: false, reason: "INVALID_CHAMELEON_TABS_CONTRACT", stages: ["universal:ir"],
    });
  });

  it("rejeita LEAK e isola outras lanes", () => {
    const leaking = irFor(chameleonTabsApplication("briefing"), "chameleon-tabs");
    expect(compileUniversalChameleonTabs(leaking, { prompt: BASE_PROMPT }, contractFor(leaking))).toMatchObject({
      ok: false, reason: "LEAK", stages: ["universal:ir", "universal:application", "universal:chameleon-tabs"],
    });
    const other = irFor({ lane: "media" }, "media");
    expect(isChameleonTabsApplication(other)).toBe(false);
    expect(compileUniversalChameleonTabs(other, { prompt: BASE_PROMPT }, contractFor(other)).ok).toBe(false);
  });
});
