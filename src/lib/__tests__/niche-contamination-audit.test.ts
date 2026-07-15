import { describe, expect, it } from "bun:test";
import { auditProject } from "../project-auditor";
import { generateSystemSpecLocal } from "../system-spec-local-engine.server";
import { resolveBlueprint } from "../project-blueprint-resolver";

// Integração: engine local → auditor. Nenhum nicho pode carregar tokens
// exclusivos de outro (pets/vacinas/tutores em academia, etc.).
const FORBIDDEN_BY_NICHE: Record<string, RegExp> = {
  academia: /\b(pets?|tutor(es)?|vacina(s|cao|ção)?|consulta[s]?|prontuario|cardapio|mesas?)\b/i,
  restaurante: /\b(pets?|tutor(es)?|vacina(s|cao|ção)?|alunos?|treinos?|barbeiro[s]?)\b/i,
  barbearia: /\b(pets?|tutor(es)?|vacina(s|cao|ção)?|alunos?|treinos?|cardapio|mesas?)\b/i,
};

const PROMPTS: Array<{ prompt: string; niche: string }> = [
  { prompt: "Crie um SaaS de academia", niche: "academia" },
  { prompt: "Crie um SaaS de restaurante", niche: "restaurante" },
  { prompt: "Crie um SaaS de barbearia", niche: "barbearia" },
];

describe("integração: geração + auditoria sem contaminação de nicho", () => {
  for (const { prompt, niche } of PROMPTS) {
    it(`${niche}: spec gerado não contém tokens de outro nicho`, () => {
      const bp = resolveBlueprint(prompt);
      expect(bp.nicho).toBe(niche);
      const spec = generateSystemSpecLocal(prompt, bp.categoria, bp);
      const json = JSON.stringify(spec).toLowerCase();
      expect(json).not.toMatch(FORBIDDEN_BY_NICHE[niche]);

      const modules = (spec.modules ?? []).map((m) => m.label ?? m.name);
      const metrics = (bp.metricas ?? []) as string[];
      const seedData = (spec.seed ?? []).flatMap((s) =>
        s.records.map((r) => Object.values(r).join(" ")),
      );
      const landingItems = (spec.pages ?? []).map((p) => p.title);

      const report = auditProject({
        requestedPrompt: prompt,
        detectedType: "saas",
        modules,
        dashboardMetrics: metrics,
        seedData,
        landingItems,
        hasAuth: true,
        hasDatabase: true,
        hasSignupPage: true,
        hasLoginPage: true,
        hasSignupCta: true,
        hasLoginCta: true,
        hasInternalApp: true,
        hasEmptyStates: true,
        primaryCta: "Criar conta grátis",
      });

      expect(report.status).not.toBe("PROJECT_CONTEXT_FAILED");
      expect(report.criticalCodes).not.toContain("CROSS_NICHE_CONTAMINATION");
      expect(report.criticalCodes).not.toContain("PROJECT_CONTEXT_FAILED");
    });
  }

  it("academia contaminada com dados de veterinária é bloqueada pelo auditor", () => {
    const report = auditProject({
      requestedPrompt: "Crie um SaaS de academia",
      detectedType: "saas",
      modules: ["Pets", "Tutores", "Vacinação", "Consultas"],
      dashboardMetrics: ["Total de pets cadastrados", "Próximas vacinas"],
      seedData: ["Thor Golden", "Mia Siamês"],
      landingItems: ["Prontuário do pet"],
      hasAuth: true,
      hasDatabase: true,
      hasSignupPage: true,
      hasLoginPage: true,
      hasSignupCta: true,
      hasLoginCta: true,
      hasInternalApp: true,
      hasEmptyStates: true,
      primaryCta: "Criar conta grátis",
    });
    expect(report.status).toBe("PROJECT_CONTEXT_FAILED");
    expect(report.criticalCodes).toContain("CROSS_NICHE_CONTAMINATION");
    expect(report.criticalCodes).toContain("PROJECT_CONTEXT_FAILED");
  });
});
