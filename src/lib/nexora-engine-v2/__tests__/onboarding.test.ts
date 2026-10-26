import { describe, expect, it } from "vitest";
import { onboardingNiche, onboardingFlow, askText, nextStep, buildPlan, onboardingScript } from "../onboarding";

const GYM = "Aplicativo da academia FitPro com treinos personalizados";
describe("Onboarding adaptativo", () => {
  it("academia tem onboarding; delivery e farmácia não", () => {
    expect(onboardingNiche(GYM)).toBe("fitness");
    expect(onboardingNiche("App de delivery da hamburgueria Brasa. Cardápio: X Burger R$ 20")).toBeNull();
    expect(onboardingNiche("App da farmácia FarmaVida")).toBeNull();
  });
  it("primeira pergunta é o nome e as próximas usam o nome", () => {
    const f = onboardingFlow(GYM)!;
    expect(f.steps[0].id).toBe("name");
    expect(askText(f.steps[1], { name: "João Silva" })).toBe("Vamos lá, João, quantos quilos você pesa?");
  });
  it("ramifica: não treina → academia? não → casa", () => {
    const f = onboardingFlow(GYM)!;
    expect(nextStep(f, "trains", "sim")).toBe("freq");
    expect(nextStep(f, "trains", "nao")).toBe("gym");
    expect(nextStep(f, "gym", "nao")).toBe("home");
    expect(nextStep(f, "goal", "massa")).toBeNull();
  });
  it("todas as opções de todos os nichos levam a uma etapa existente ou ao fim", () => {
    for (const p of [GYM, "app de nutrição", "app de estudos para ENEM", "app de finanças pessoais", "app de skincare", "app de hábitos", "app de inglês"]) {
      const f = onboardingFlow(p)!; const ids = new Set(f.steps.map((s) => s.id));
      for (const s of f.steps) for (const n of [s.next, ...(s.opts ?? []).map((o) => o.next)]) if (n) expect(ids.has(n)).toBe(true);
    }
  });
  it("sedentário recebe 3 dias de adaptação em casa", () => {
    const p = buildPlan("fitness", { name: "João", trains: "nao", gym: "nao", home: "casa", goal: "saude", weight: "80", height: "180" });
    expect(p.title).toContain("João");
    expect(p.title).toContain("em casa");
    expect(p.items).toHaveLength(3);
    expect(p.title).toContain("IMC 24.7");
  });
  it("finanças divide renda 50/30/20", () => {
    expect(buildPlan("finance", { name: "Ana", income: "3000", debt: "nao", goal: "reserva" }).items[0]).toContain("1500,00");
  });
  it("script roda sozinho no navegador", () => {
    const js = onboardingScript(GYM).replace(/^<script>|<\/script>$/g, "");
    expect(() => new Function(js)).not.toThrow();
    expect(onboardingScript("loja de roupas")).toBe("");
  });
});
