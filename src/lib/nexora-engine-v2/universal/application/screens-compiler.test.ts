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
import { compileUniversalScreens, isScreensApplication } from "./screens-compiler";

const screensApplication = (brand = "Painel Claro") => ({
  lane: "screens", brand, tagline: "Informação declarada", accentColor: "#2468ac",
  screens: [{ title: "Início", lines: ["Conteúdo fiel ao contrato"] }, { title: "Perfil", lines: ["Dados do perfil"] }],
});

describe("Universal Screens Compiler — 3.6.3.6", () => {
  it("compila telas declaradas e preserva estágios, marca, conteúdo e hero", () => {
    const ir = irFor(screensApplication(), "screens");
    expect(isScreensApplication(ir)).toBe(true);
    const hero = "https://images.example.com/screens.jpg";
    const result = compileUniversalScreens(ir, { prompt: BASE_PROMPT, visuals: { hero } }, contractFor(ir));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.stages).toEqual(["universal:ir", "universal:application", "universal:screens", "gate"]);
    expect(result.html).toContain("Painel Claro");
    expect(result.html).toContain("Conteúdo fiel ao contrato");
    expect(result.html).toContain(hero);
  });

  it("falha fechada para lane incompatível e lista de telas vazia", () => {
    const ir = irFor(screensApplication(), "screens");
    const wrong = irFor({ ...screensApplication(), lane: "tabs" }, "tabs");
    expect(isScreensApplication(wrong)).toBe(false);
    expect(compileUniversalScreens(wrong, { prompt: BASE_PROMPT }, contractFor(wrong))).toMatchObject({
      ok: false, reason: "INVALID_SCREENS_CONTRACT", stages: ["universal:ir"],
    });
    const empty = irFor({ ...screensApplication(), screens: [] }, "screens");
    expect(compileUniversalScreens(empty, { prompt: BASE_PROMPT }, contractFor(ir))).toMatchObject({
      ok: false, reason: "INVALID_SCREENS_CONTRACT", stages: ["universal:ir"],
    });
  });

  it("rejeita vazamento e não captura outra lane", () => {
    const leaking = irFor(screensApplication("briefing"), "screens");
    expect(compileUniversalScreens(leaking, { prompt: BASE_PROMPT }, contractFor(leaking))).toMatchObject({
      ok: false, reason: "LEAK", stages: ["universal:ir", "universal:application", "universal:screens"],
    });
    const other = irFor({ lane: "media" }, "media");
    expect(isScreensApplication(other)).toBe(false);
    expect(compileUniversalScreens(other, { prompt: BASE_PROMPT }, contractFor(other)).ok).toBe(false);
  });
});
