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
import { compileUniversalTabs, isTabsApplication } from "./tabs-compiler";

const tabsApplication = (brand = "Abas Nexora") => ({
  lane: "tabs", brand, tagline: "Abas definidas pelo usuário", accentColor: "#2468ac",
  tabs: { declaredTabs: [
    { title: "Início", lines: ["Resumo do aplicativo"], icon: "home" },
    { title: "Biblioteca", lines: ["Conteúdo da biblioteca"], icon: "book" },
  ], pixKey: null, whatsapp: null },
});

describe("Universal Tabs Compiler — 3.6.3.6", () => {
  it("compila as abas do IR sem reconstruí-las pelo prompt", () => {
    const ir = irFor(tabsApplication(), "tabs");
    expect(isTabsApplication(ir)).toBe(true);
    const result = compileUniversalTabs(ir, { prompt: BASE_PROMPT }, contractFor(ir));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.stages).toEqual(["universal:ir", "universal:application", "universal:tabs", "gate"]);
    expect(result.html).toContain("Abas Nexora");
    expect(result.html).toContain("Conteúdo da biblioteca");
    expect(result.html).toContain("Resumo do aplicativo");
  });

  it("falha fechada para lane errada ou menos de duas abas", () => {
    const ir = irFor(tabsApplication(), "tabs");
    const wrong = irFor({ ...tabsApplication(), lane: "screens" }, "screens");
    expect(isTabsApplication(wrong)).toBe(false);
    expect(compileUniversalTabs(wrong, { prompt: BASE_PROMPT }, contractFor(wrong))).toMatchObject({
      ok: false, reason: "INVALID_TABS_CONTRACT", stages: ["universal:ir"],
    });
    const one = irFor({ ...tabsApplication(), tabs: { ...tabsApplication().tabs, declaredTabs: [tabsApplication().tabs.declaredTabs[0]] } }, "tabs");
    expect(compileUniversalTabs(one, { prompt: BASE_PROMPT }, contractFor(ir))).toMatchObject({
      ok: false, reason: "INVALID_TABS_CONTRACT", stages: ["universal:ir"],
    });
  });

  it("rejeita LEAK e isola as demais lanes", () => {
    const leaking = irFor(tabsApplication("briefing"), "tabs");
    expect(compileUniversalTabs(leaking, { prompt: BASE_PROMPT }, contractFor(leaking))).toMatchObject({
      ok: false, reason: "LEAK", stages: ["universal:ir", "universal:application", "universal:tabs"],
    });
    const other = irFor({ lane: "media" }, "media");
    expect(isTabsApplication(other)).toBe(false);
    expect(compileUniversalTabs(other, { prompt: BASE_PROMPT }, contractFor(other)).ok).toBe(false);
  });
});
