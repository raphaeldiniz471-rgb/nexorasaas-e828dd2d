import { describe, expect, it } from "vitest";
import { buildUniversalIR } from "../../ir/builder";
import type { UniversalIR } from "../../ir/schema";
import { runUniversalCreation, type UniversalContract } from "../../universal-engine";
import { compileUniversalModular } from "./modular-compiler";

const MODULAR = [
  "Crie um aplicativo de hábitos chamado Rotina Viva com checklist diário.",
  "Beber água, Treinar e Ler.",
].join("\n");

const contractFor = (ir: UniversalIR): UniversalContract => ({
  lane: ir.meta.intentLane,
  kind: ir.meta.primaryKind,
  families: [...new Set(ir.modules.map((module) => module.block))],
  capabilities: ir.capabilities.resolved,
  serverEnforced: ir.capabilities.serverEnforced,
  unmet: ir.capabilities.unmetConditions.map((item) => item.capability + ": " + item.reason),
});

const modularIR = () => buildUniversalIR({ prompt: MODULAR, brand: "Rotina Viva" });

const manifestOf = (html: string): Record<string, unknown> => {
  const matches = [...html.matchAll(/<script type="application\/json" id="m-data">([\s\S]*?)<\/script>/g)];
  expect(matches).toHaveLength(1);
  expect(matches[0]?.[1]).toBeTruthy();
  return JSON.parse(matches[0]![1]!) as Record<string, unknown>;
};

describe("Universal Modular Application Compiler — 3.6.3.6", () => {
  it("roteia a lane modular pelo Universal e preserva os estágios", () => {
    const hero = "https://images.example.com/rotina-viva-hero.jpg";
    const result = runUniversalCreation({ prompt: MODULAR, projectName: "Rotina Viva", visuals: { hero } });
    expect(result.ok).toBe(true);
    expect(result.stages).toEqual(["universal:ir", "universal:application", "universal:app-modular", "gate"]);
    if (!result.ok) return;

    const data = manifestOf(result.html);
    expect(result.html).toContain('data-app="modular"');
    expect(result.html).toContain('id="nx-gate"');
    expect(result.html).toContain("nx-mod-");
    expect(data.brand).toBe("Rotina Viva");
    expect(data.hero).toBe(hero);
  });

  it("compila timer, features, widgetKind e onboarding exclusivamente do ApplicationContract", () => {
    const ir = modularIR();
    expect(ir.application?.lane).toBe("modular");
    if (ir.application?.lane !== "modular") return;

    const declared = {
      ...ir,
      application: {
        ...ir.application,
        tagline: "Evolua um passo por dia",
        routine: {
          ...ir.application.routine,
          timerSeconds: 900,
          features: [{ name: "Somente contrato", detail: "Declarado no IR", widgetKind: "goal" as const }],
        },
      },
    } as UniversalIR;
    const prompt = MODULAR + "\nFunção extra: esta função existe apenas no prompt e não deve ser compilada.";
    const result = compileUniversalModular(declared, { prompt }, contractFor(ir));
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const data = manifestOf(result.html);
    expect(data).toMatchObject({
      brand: "Rotina Viva",
      lead: "Evolua um passo por dia",
      timer: 900,
      features: [{ name: "Somente contrato", detail: "Declarado no IR", k: "goal" }],
    });
    expect(JSON.stringify(data.features)).not.toContain("Função extra");
  });

  it("preserva tema claro, cor declarada, hero de fallback e contexto cloud", () => {
    const ir = modularIR();
    if (ir.application?.lane !== "modular") return;
    const application = { ...ir.application, accentColor: "#2468ac" };
    const visualIR = { ...ir, application } as UniversalIR;
    const hero = "https://images.example.com/fallback-hero.jpg";
    const result = compileUniversalModular(visualIR, {
      prompt: "Crie um aplicativo com tema claro e fundo branco.",
      images: [hero],
      cloud: { url: "https://api.example.com", key: "public-key", app: "rotina-viva" },
    }, contractFor(ir));
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const data = manifestOf(result.html);
    expect(result.html).toContain("--bg:#f6f7f9");
    expect(result.html).toContain("--ac:#2468ac");
    expect(data.hero).toBe(hero);
    expect(data.cloud).toEqual({ url: "https://api.example.com", key: "public-key", app: "rotina-viva" });
  });

  it("falha fechada para lane incompatível e timer inválido", () => {
    const ir = modularIR();
    const contract = contractFor(ir);
    const wrongLane = { ...ir, application: undefined } as unknown as UniversalIR;
    expect(compileUniversalModular(wrongLane, { prompt: MODULAR }, contract)).toMatchObject({
      ok: false, reason: "INVALID_MODULAR_CONTRACT", stages: ["universal:ir"],
    });

    if (ir.application?.lane !== "modular") throw new Error("Fixture não gerou lane modular.");
    const invalidTimer = {
      ...ir,
      application: { ...ir.application, routine: { ...ir.application.routine, timerSeconds: -1 } },
    } as UniversalIR;
    expect(compileUniversalModular(invalidTimer, { prompt: MODULAR }, contract)).toMatchObject({
      ok: false, reason: "INVALID_MODULAR_CONTRACT", stages: ["universal:ir"],
    });
  });

  it("rejeita vazamentos de conteúdo antes de entregar o HTML", () => {
    const ir = modularIR();
    if (ir.application?.lane !== "modular") return;
    const leaking = { ...ir, application: { ...ir.application, brand: "briefing" } } as UniversalIR;
    expect(compileUniversalModular(leaking, { prompt: MODULAR }, contractFor(ir))).toMatchObject({
      ok: false,
      reason: "LEAK",
      stages: ["universal:ir", "universal:application", "universal:app-modular"],
    });
  });

  it("mantém SaaS e Website em seus compiladores existentes", () => {
    const saas = runUniversalCreation({
      prompt: "Crie um SaaS chamado PetNexus com Tutores (nome, telefone) e Pets (nome, especie, tutor).",
    });
    expect(saas.ok).toBe(true);
    expect(saas.stages).toContain("universal:modular");
    expect(saas.stages).not.toContain("universal:app-modular");

    const website = runUniversalCreation({
      prompt: "Crie um site institucional para a Clínica Horizonte. Sobre: Atendimento desde 2010.",
    });
    expect(website.ok).toBe(true);
    expect(website.stages).toContain("universal:website");
    expect(website.stages).not.toContain("universal:app-modular");
  });
});
