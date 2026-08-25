import { describe, it, expect } from "vitest";
import { analyzeSaasPromptCompleteness } from "./saas-prompt-completeness";
import { requiresDiscoveryInterview } from "./project-intent-classifier";

const COMPLETO = `Quero um SaaS de gestão para academia chamado "FitCore", modelo pago com assinatura mensal.
Módulos: dashboard, financeiro, agenda, clientes (alunos), funcionários e relatórios.
Perfis de acesso: administrador, gerente, professor e aluno, cada um com seu painel e login próprio,
com recuperação de senha e login com Google. Banco de dados com RLS, policies, triggers e auditoria.
Terá landing page de vendas com preços, contato e depoimentos. Design minimalista dark, paleta azul, tipografia Inter.
Integrações: Stripe e WhatsApp. Público-alvo: donos de academias no Brasil.`;

const INCOMPLETO = "Quero um SaaS para minha empresa, faça bonito.";

describe("completude do prompt de SaaS", () => {
  it("prompt que responde tudo dispensa a entrevista", () => {
    const a = analyzeSaasPromptCompleteness(COMPLETO);
    expect(a.complete).toBe(true);
    expect(a.score).toBeGreaterThanOrEqual(75);
    expect(requiresDiscoveryInterview(COMPLETO)).toBe(false);
  });

  it("respostas derivadas do prompt têm o essencial do Documento Mestre", () => {
    const { answers } = analyzeSaasPromptCompleteness(COMPLETO);
    expect(answers.systemType).toBe("Academia");
    expect((answers.roles as string[]).length).toBeGreaterThanOrEqual(2);
    expect((answers.modules as string[]).length).toBeGreaterThanOrEqual(3);
    expect((answers.logins as string[]).length).toBeGreaterThanOrEqual(1);
    expect(answers.hasLanding).toBe(true);
    expect(answers.business).toBe("pago");
    expect(answers.discoverySource).toBe("prompt");
  });

  it("prompt vago continua exigindo entrevista", () => {
    const a = analyzeSaasPromptCompleteness(INCOMPLETO);
    expect(a.complete).toBe(false);
    expect(a.missing.length).toBeGreaterThan(0);
    expect(requiresDiscoveryInterview("Quero um SaaS de gestão com painel e login para minha empresa")).toBe(true);
  });

  it("é determinístico", () => {
    expect(analyzeSaasPromptCompleteness(COMPLETO)).toEqual(analyzeSaasPromptCompleteness(COMPLETO));
  });
});
