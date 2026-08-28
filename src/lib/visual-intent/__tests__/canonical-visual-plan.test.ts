import { describe, expect, it, beforeEach } from "vitest";
import {
  __resetVisualPlanRegistry,
  canonicalGenerationId,
  getCanonicalVisualPlan,
  hydrateLegacyVisualPlan,
  regenerateVisualPlan,
  resolveCanonicalVisualPlan,
  visualPlanTelemetry,
} from "../visual-generation-plan";
import { deriveUniqueArchitecture } from "@/lib/architecture-director";

const PROMPT = "Quero um site para uma pizzaria artesanal em Niterói com cardápio, delivery e reservas";

beforeEach(() => __resetVisualPlanRegistry());

describe("Canonical Visual Generation Plan V1", () => {
  it("cria um único plano por geração e reutiliza para outros consumidores", () => {
    const g = canonicalGenerationId("p1", PROMPT);
    const a = resolveCanonicalVisualPlan({ generationId: g, prompt: PROMPT }, "ai-builder");
    const b = resolveCanonicalVisualPlan({ generationId: g, prompt: PROMPT }, "architecture-director");
    expect(b.planId).toBe(a.planId);
    expect(b.fingerprint).toBe(a.fingerprint);
    const t = visualPlanTelemetry(g);
    expect(t.visualPlanCount).toBe(1);
    expect(t.multipleVisualPlansPerGeneration).toBe(false);
    expect(t.visualPlanConsumers).toContain("architecture-director");
  });

  it("é determinístico: mesmo prompt + mesmo seed = mesmo fingerprint", () => {
    const one = resolveCanonicalVisualPlan({ generationId: "g1", prompt: PROMPT, seed: "s" });
    __resetVisualPlanRegistry();
    const two = resolveCanonicalVisualPlan({ generationId: "g2", prompt: PROMPT, seed: "s" });
    expect(two.fingerprint).toBe(one.fingerprint);
  });

  it("regeneração é explícita e versionada com histórico", () => {
    const g = "gr";
    const v1 = resolveCanonicalVisualPlan({ generationId: g, prompt: PROMPT });
    const v2 = regenerateVisualPlan({ generationId: g, prompt: PROMPT }, "fidelity_gate_failed");
    expect(v2.planVersion).toBe(2);
    expect(v2.history[0]?.planId).toBe(v1.planId);
    expect(getCanonicalVisualPlan(g)?.planId).toBe(v2.planId);
    expect(visualPlanTelemetry(g).visualPlanRegenerated).toBe(true);
  });

  it("divergence guard registra tentativa de segundo plano e mantém o canônico", () => {
    const g = "gd";
    const a = resolveCanonicalVisualPlan({ generationId: g, prompt: PROMPT }, "ai-builder");
    const b = resolveCanonicalVisualPlan({ generationId: g, prompt: "outro prompt totalmente diferente" }, "other");
    expect(b.planId).toBe(a.planId);
    expect(visualPlanTelemetry(g).visualPlanDivergence).toBe(1);
  });

  it("Architecture Director consome o plano canônico (não cria outro)", () => {
    const g = canonicalGenerationId("p2", PROMPT);
    const canonical = resolveCanonicalVisualPlan({ generationId: g, prompt: PROMPT, seed: "seed-x" }, "ai-builder");
    const arch = deriveUniqueArchitecture({ sourcePrompt: PROMPT, generationId: g, seed: "seed-x" });
    expect(arch.pages.length).toBeGreaterThan(0);
    const t = visualPlanTelemetry(g);
    expect(t.visualPlanId).toBe(canonical.planId);
    expect(t.visualPlanCount).toBe(1);
    expect(t.visualPlanConsumers).toContain("architecture-director");
  });

  it("tokens e diretiva derivam do mesmo plano", () => {
    const p = resolveCanonicalVisualPlan({ generationId: "gt", prompt: PROMPT });
    expect(p.directive).toBe(p.plan.directive);
    expect(p.tokens.fingerprint).toBeTruthy();
    expect(p.fingerprint.startsWith("vfp_")).toBe(true);
  });

  it("legacy é hidratado no mesmo contrato canônico", () => {
    const p = hydrateLegacyVisualPlan({ generationId: "gl", prompt: PROMPT });
    expect(p.source).toBe("hydrated-legacy");
    expect(p.planVersion).toBe(1);
    expect(p.tokens).toBeTruthy();
  });

  it("prompts diferentes geram fingerprints visuais diferentes", () => {
    const a = resolveCanonicalVisualPlan({ generationId: "ga", prompt: PROMPT });
    const b = resolveCanonicalVisualPlan({
      generationId: "gb",
      prompt: "Escritório de advocacia tributária sóbrio, institucional, sem promoções, foco em credibilidade",
    });
    expect(b.fingerprint).not.toBe(a.fingerprint);
  });
});
