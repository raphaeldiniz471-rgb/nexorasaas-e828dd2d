import { describe, expect, it } from "vitest";
import { buildVisualGenerationPlan, auditPromptFidelity, interpretPrompt } from "../index";

const plan = (prompt: string, seed = "seed-1", priors: { tokens: string[] }[] = []) =>
  buildVisualGenerationPlan({ prompt, seed, priorFingerprints: priors });

describe("prompt interpreter", () => {
  it("lê estilo, cor, funcionalidades e restrições explícitas", () => {
    const i = interpretPrompt(
      "Quero um site minimalista para minha clínica, fundo branco, sem cards, com agendamento e depoimentos. Cor azul.",
    );
    expect(i.styles).toContain("minimalista");
    expect(i.colors.explicitBackground).toBe("light");
    expect(i.colors.requested.length).toBeGreaterThan(0);
    expect(i.features).toContain("agendamento");
    expect(i.constraints.find((c) => c.target === "cards")?.kind).toBe("forbid");
    expect(i.evidence.length).toBeGreaterThan(0);
  });

  it("marca prompt genérico com baixa especificidade", () => {
    expect(interpretPrompt("quero um site").specificity).toBeLessThan(0.35);
  });
});

describe("constraint priority", () => {
  it("nunca aplica cards quando o usuário proibiu", () => {
    const p = plan("site editorial para estúdio de arquitetura, sem cards, fundo preto");
    expect(p.direction.componentStyle.cards).toBe(false);
    expect(p.architecture.cardsAllowed).toBe(false);
    expect(p.direction.colors.mode).toBe("dark");
  });

  it("respeita ausência de animação", () => {
    const p = plan("landing simples sem animação para contador");
    expect(p.direction.motion).toBe("none");
  });
});

describe("estrutura dirigida por intenção", () => {
  it("não força hero quando o usuário pede abertura por frase de impacto", () => {
    const p = plan("site com frase de impacto no topo, sem imagens, para consultoria jurídica");
    expect(p.architecture.hasHero).toBe(false);
    expect(p.architecture.opening).toBe("statement");
  });

  it("abre pela galeria quando o pedido é visual", () => {
    const p = plan("portfólio de fotógrafo, abra com galeria de fotos, estilo cinematográfico");
    expect(["gallery", "immersive", "image"]).toContain(p.architecture.opening);
    expect(p.architecture.gallery).toBe(true);
  });

  it("só cria seções com justificativa", () => {
    const p = plan("página curta só para agendar consulta, direto, sem preços");
    for (const s of p.architecture.sections) expect(s.why.length).toBeGreaterThan(3);
    expect(p.architecture.sections.some((s) => s.kind === "pricing")).toBe(false);
  });

  it("prompt rico gera mais profundidade que prompt escasso", () => {
    const rich = plan(
      "site completo e detalhado para escola de idiomas com galeria, equipe, depoimentos, preços, faq, blog e formulário de contato",
    );
    const sparse = plan("página curta e direta só o essencial para meu barbeiro");
    expect(rich.architecture.sectionCount).toBeGreaterThan(sparse.architecture.sectionCount);
  });
});

describe("diversidade e anti-repetição", () => {
  it("prompts diferentes no mesmo nicho geram fingerprints diferentes", () => {
    const a = plan("barbearia moderna, estilo brutalista, fundo preto, sem cards", "s-a");
    const b = plan("barbearia acolhedora e clara com galeria e agendamento online", "s-b");
    expect(a.fingerprint.hash).not.toBe(b.fingerprint.hash);
  });

  it("recompõe quando a assinatura repete projetos anteriores", () => {
    const first = plan("site para pizzaria com cardápio, depoimentos e reserva de mesa", "seed-x");
    const second = buildVisualGenerationPlan({
      prompt: "site para pizzaria com cardápio, depoimentos e reserva de mesa",
      seed: "seed-x",
      priorFingerprints: [{ tokens: first.fingerprint.tokens }],
    });
    expect(second.recomposed).toBe(true);
    expect(second.fingerprint.hash).not.toBe(first.fingerprint.hash);
  });

  it("mesmo prompt + mesmo seed sem histórico é determinístico", () => {
    const a = plan("clínica odontológica premium com agendamento", "det");
    const b = plan("clínica odontológica premium com agendamento", "det");
    expect(a.fingerprint.hash).toBe(b.fingerprint.hash);
  });
});

describe("traceabilidade", () => {
  it("toda decisão tem origem rastreável", () => {
    const p = plan("site de luxo para joalheria, fundo escuro, dourado, sem cards");
    expect(p.traceability.length).toBeGreaterThan(3);
    for (const t of p.traceability) expect(t.quote.length).toBeGreaterThan(0);
    expect(p.reasoning.statement).toMatch(/desenhado/i);
    expect(p.directive).toMatch(/DIREÇÃO DE ARTE NEXORA/);
  });
});

describe("quality gate de fidelidade", () => {
  const requested = plan("site para clínica com agendamento, fundo escuro, cor #FF0055, sem cards");

  it("reprova quando o pedido explícito é traído", () => {
    const html = `<html><body style="background:#FFFFFF"><h1>Clínica</h1><section class="card">a</section></body></html>`;
    const r = auditPromptFidelity(html, requested);
    expect(r.passed).toBe(false);
    expect(r.issues.map((i) => i.code)).toContain("background_mode_lost");
  });

  it("aponta funcionalidade perdida", () => {
    const html = `<html><body style="background:#0B0B0C;color:#FF0055"><h1>Clínica</h1>${"<section>bloco</section>".repeat(6)}</body></html>`;
    const r = auditPromptFidelity(html, requested);
    expect(r.issues.map((i) => i.code)).toContain("feature_intent_lost");
  });
});
