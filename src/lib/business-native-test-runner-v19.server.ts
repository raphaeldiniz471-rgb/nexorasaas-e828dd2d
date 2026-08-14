import { BusinessContentArchitectureGenerator } from "./business-content-architecture.server";
import { BusinessNativeGenerationGateV19, V19Metrics } from "./business-native-generation-gate-v19.server";
import { buildProjectIntent } from "./ui-intent-composer.server";

export interface StressTestResultV19 {
  scenarioId: string;
  verdict: "PASS" | "FAIL" | "WARN";
  metrics: V19Metrics;
  evidence: string;
}

export class BusinessNativeTestRunnerV19 {
  static async executeScenario(prompt: string): Promise<StressTestResultV19> {
    const intent = buildProjectIntent({
      masterDocument: {
        identity: { name: "Test Biz", goal: prompt, business: prompt },
        meta: { sourcePrompt: prompt }
      }
    });

    if (!intent) return { scenarioId: "error", verdict: "FAIL", metrics: {} as any, evidence: "Failed to build intent" };

    const arch = BusinessContentArchitectureGenerator.generate(intent);
    const audit = BusinessNativeGenerationGateV19.audit(arch);

    return {
      scenarioId: prompt.slice(0, 20),
      verdict: audit.passed ? "PASS" : "FAIL",
      metrics: audit.metrics,
      evidence: `V19_AUDIT: ${audit.findings.join(", ") || "INTEGRITY_VERIFIED"}`
    };
  }

  static async runSuite(): Promise<StressTestResultV19[]> {
    const scenarios = [
      "Restaurante japonês de luxo com reserva online",
      "SaaS de gestão financeira para pequenas empresas B2B",
      "Advocacia especializada em direito digital e privacidade",
      "Delivery de comida caseira saudável com foco em velocidade",
      "Estúdio de fotografia para casamentos premium"
    ];

    const results = await Promise.all(scenarios.map(s => this.executeScenario(s)));
    return results;
  }
}
