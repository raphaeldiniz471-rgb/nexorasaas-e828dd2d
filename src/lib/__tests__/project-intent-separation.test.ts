import { describe, expect, it } from "bun:test";
import { classifyProjectIntent, requiresDiscoveryInterview } from "../project-intent-classifier";

describe("NEXORA — SEPARAÇÃO DEFINITIVA", () => {
  it("TESTE 1: 'Crie um aplicativo de lista de tarefas' -> application, entrevista NÃO", () => {
    const p = "Crie um aplicativo de lista de tarefas";
    expect(classifyProjectIntent(p)).toBe("application");
    expect(requiresDiscoveryInterview(p)).toBe(false);
  });

  it("TESTE 2: 'Crie um SaaS de gerenciamento' -> saas, entrevista NÃO", () => {
    const p = "Crie um SaaS de gerenciamento";
    expect(classifyProjectIntent(p)).toBe("saas");
    expect(requiresDiscoveryInterview(p)).toBe(false);
  });

  it("TESTE 3: 'site institucional' -> website, entrevista NÃO", () => {
    const p = "Crie um site institucional para clínica";
    expect(classifyProjectIntent(p)).toBe("website");
    expect(requiresDiscoveryInterview(p)).toBe(false);
  });
});
