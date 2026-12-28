import { describe, it, expect } from "vitest";
import { isModularAppPrompt, extractFeatures, buildModularSpec, renderModularApp } from "../app-modular";
import { runEngineV2 } from "../index";
import { canGenerateAiImages } from "../image-policy";

const TITAN = "Crie um aplicativo para a academia 'Titan Fitness' focado nos treinos e na evolução dos alunos. O app deve ter ficha de musculação, rotina de exercícios personalizada para cada pessoa e acompanhamento de metas.";
const APEX = "Crie um aplicativo chamado Apex Performance para academia com treinos personalizados, ficha de exercícios, painel administrativo e assinaturas.";
const BEES = "Crie um aplicativo para apicultores acompanharem a colheita de mel com checklist diário, inspeção das colmeias e registro de umidade.";

describe("app modular universal", () => {
  it("app de qualquer nicho vira app modular, nunca landing page", () => {
    for (const p of [TITAN, APEX, BEES]) {
      expect(isModularAppPrompt(p)).toBe(true);
      const r = runEngineV2({ prompt: p });
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.stages).toContain("app:modular");
        expect(r.html).toContain('data-app="modular"');
        expect(r.html).not.toContain("Fale conosco");
      }
    }
  });

  it("não captura loja, delivery, mídia, SaaS explícito ou site", () => {
    expect(isModularAppPrompt("Crie uma loja de ternos: Terno Slim R$ 200,00")).toBe(false);
    expect(isModularAppPrompt("Crie um aplicativo de delivery para a hamburgueria Burger Vault")).toBe(false);
    expect(isModularAppPrompt("Crie um app de streaming de músicas com playlists")).toBe(false);
    expect(isModularAppPrompt("Crie um aplicativo SaaS CRM para clínicas")).toBe(false);
    expect(isModularAppPrompt("Crie um site para minha barbearia")).toBe(false);
  });

  it("lê as funções pedidas até o fim do prompt", () => {
    const names = extractFeatures(BEES).map((f) => f.name.toLowerCase());
    expect(names).toEqual(expect.arrayContaining(["checklist diário", "inspeção das colmeias", "registro de umidade"]));
    const t = extractFeatures("Crie um aplicativo para a academia Titan focado nos treinos e na evolução dos alunos. O app deve ter ficha de musculação, rotina de exercícios e acompanhamento de metas.").map((f) => f.name);
    expect(t).toEqual(["Ficha de musculação", "Rotina de exercícios", "Acompanhamento de metas"]);
  });

  it("libera foto por IA para app modular", () => {
    expect(canGenerateAiImages(BEES)).toBe(true);
  });

  it("renderiza os blocos: dias, progresso, timer, gaveta, navegação e onboarding", () => {
    const html = renderModularApp(buildModularSpec(TITAN, "Titan Fitness", ""), { hero: "https://x.test/h.png" });
    for (const k of ['id="m-nav"', 'id="m-sh"', 'id="m-onb"', "m-days", "m-ring", "data-tm", "nx_app_state"]) expect(html).toContain(k);
    expect(buildModularSpec(TITAN, "T", "").flow?.niche).toBe("fitness");
  });
});

import { checkNum, onboardingFlow } from "../onboarding";
describe("faixas realistas no onboarding", () => {
  const f = onboardingFlow("App de treino de academia com ficha e metas")!;
  const h = f.steps.find((s) => s.id === "height")!, w = f.steps.find((s) => s.id === "weight")!;
  it("recusa altura 78 cm", () => expect(checkNum(h, "78")).not.toBeNull());
  it("aceita altura 178 cm", () => expect(checkNum(h, "178")).toBeNull());
  it("recusa peso 900 kg", () => expect(checkNum(w, "900")).not.toBeNull());
  it("aceita peso 78,5", () => expect(checkNum(w, "78,5")).toBeNull());
});
