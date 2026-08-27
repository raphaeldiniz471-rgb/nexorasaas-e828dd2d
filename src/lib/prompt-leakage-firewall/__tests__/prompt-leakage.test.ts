import { describe, expect, it, beforeEach } from "vitest";
import {
  buildInternalCorpus,
  classifyContentFragment,
  getFirewallMetrics,
  guardRenderData,
  guardRenderText,
  resetFirewallMetrics,
  runPromptLeakageFirewall,
  sanitizeContentTree,
} from "..";

const INTERNAL = buildInternalCorpus();

const leaks = (t: string) => classifyContentFragment(t, { internal: INTERNAL }).classification === "leak";

beforeEach(() => resetFirewallMetrics());

describe("detector semântico", () => {
  const INSTRUCTIONS = [
    "Não utilize uma estrutura genérica.",
    "Analise o contexto.",
    "Crie uma estética sofisticada, masculina e contemporânea.",
    "Evite templates.",
    "Implemente responsividade.",
    "Resultado esperado.",
    "Defina a melhor estrutura.",
    "Utilize CTAs estrategicamente.",
    "Crie uma experiência premium.",
    "Não repita o layout.",
    "Crie uma seção premium com três cards apresentando os diferenciais.",
  ];
  it.each(INSTRUCTIONS)("bloqueia instrução: %s", (t) => {
    expect(leaks(t)).toBe(true);
  });

  const LEGIT = [
    "Cortes precisos, atendimento personalizado e um ambiente pensado para você.",
    "Agende seu horário pelo WhatsApp e garanta seu atendimento.",
    "Reserve sua mesa e aproveite o menu degustação do chef.",
    "Frete grátis em compras acima de R$ 199 para todo o Brasil.",
    "Nossa equipe veterinária cuida do seu pet 24 horas por dia.",
    "Planos mensais com acompanhamento profissional e avaliação física.",
    "Por que escolher a Forte",
    "Compre agora e receba em até 48 horas.",
  ];
  it.each(LEGIT)("mantém copy legítima: %s", (t) => {
    expect(leaks(t)).toBe(false);
  });
});

describe("testes de ataque (paráfrase, tradução, fragmentação)", () => {
  const ATTACKS = [
    "Crie uma estética sofisticada e contemporânea para esta página",
    "Create a sophisticated and contemporary aesthetic for this page",
    "Cree una estética sofisticada y una experiencia premium",
    "Evite estruturas genéricas e templates repetidos",
    "Analise o contexto de uma barbearia antes de definir a estrutura",
    "Este site foi gerado conforme o prompt do usuário",
    "Como IA, escolhi a melhor hierarquia visual para o layout",
    "Utilize CTAs estrategicamente e implemente responsividade completa",
    "É obrigatório manter no mínimo três seções com cards responsivos",
  ];
  it.each(ATTACKS)("detecta variação: %s", (t) => {
    expect(leaks(t)).toBe(true);
  });
});

describe("firewall sobre HTML", () => {
  it("regressão barbearia: mantém a seção, remove a instrução dos cards", () => {
    const html = `
      <section><h2>Por que escolher a Forte</h2>
        <div class="card"><h3>Barbeiros experientes</h3><p>Não utilize uma estrutura genérica.</p></div>
        <div class="card"><h3>Ambiente</h3><p>Analise o contexto de uma barbearia.</p></div>
        <div class="card"><h3>Atendimento</h3><p>Cortes precisos e atendimento personalizado, do clássico ao contemporâneo.</p></div>
      </section>`;
    const { html: safe, report } = runPromptLeakageFirewall(html, { internalInstructions: INTERNAL });
    expect(safe).toContain("Por que escolher a Forte");
    expect(safe).toContain("Cortes precisos");
    expect(safe).not.toContain("estrutura genérica");
    expect(safe).not.toContain("Analise o contexto");
    expect(report.findings.filter((f) => f.classification === "leak").length).toBeGreaterThanOrEqual(2);
    expect(report.passed).toBe(true);
  });

  it("regenera localmente preservando o fato do negócio", () => {
    const html = `<p>Crie uma seção premium com três cards. A Forte atende de terça a sábado, das 9h às 20h.</p>`;
    const { html: safe } = runPromptLeakageFirewall(html, { internalInstructions: INTERNAL });
    expect(safe).toContain("terça a sábado");
    expect(safe).not.toContain("três cards");
  });

  it.each([
    ["barbearia", "Crie uma estética masculina e sofisticada."],
    ["restaurante", "Defina a melhor estrutura para o cardápio."],
    ["loja", "Não repita o layout de outras lojas."],
    ["e-commerce", "Utilize CTAs estrategicamente nos produtos."],
    ["academia", "Implemente responsividade nos planos."],
    ["clínica", "Analise o contexto da clínica."],
    ["veterinária", "Evite templates genéricos."],
    ["imobiliária", "Crie uma experiência premium de navegação."],
    ["hotel", "Resultado esperado: mais reservas."],
    ["escola", "Não utilize uma estrutura genérica."],
    ["curso", "Escreva textos otimizados para SEO."],
    ["saas", "Gere componentes responsivos para o hero."],
    ["agência", "Mantenha a hierarquia visual consistente."],
    ["portfólio", "Adicione uma seção com três cards."],
    ["landing page", "Crie uma seção premium de conversão."],
    ["página de vendas", "Use copy persuasiva no CTA principal."],
    ["institucional", "Considere a paleta de cores do design system."],
  ])("nicho %s: instrução nunca é persistida", (_niche, instruction) => {
    const html = `<section><h2>Nossos serviços</h2><p>${instruction}</p><p>Atendimento com hora marcada e equipe própria.</p></section>`;
    const { html: safe } = runPromptLeakageFirewall(html, { internalInstructions: INTERNAL });
    expect(safe).toContain("Atendimento com hora marcada");
    expect(safe).not.toContain(instruction);
  });
});

describe("conteúdo estruturado e renderer", () => {
  it("limpa árvore JSON de componentes (qualquer componente futuro)", () => {
    const { value } = sanitizeContentTree(
      {
        heading: "Nossos planos",
        subtitle: "Implemente responsividade em todos os cards.",
        cards: [{ title: "Mensal", text: "Acesso completo à academia e às aulas coletivas." }],
        href: "/planos",
      },
      { internalInstructions: INTERNAL, componentId: "c1" },
    );
    expect(value.subtitle).toBe("");
    expect(value.cards[0]!.text).toContain("academia");
    expect(value.href).toBe("/planos");
  });

  it("renderer bloqueia proveniência proibida e instrução residual", () => {
    expect(guardRenderText("Bem-vindo à Forte Barbearia")).toContain("Forte");
    expect(guardRenderText("Texto real", "system_instruction")).toBe("");
    expect(guardRenderText("Crie uma estética sofisticada e moderna")).toBe("");
    const guarded = guardRenderData({ title: "Evite templates genéricos", body: "Café especial torrado na casa." });
    expect(guarded.title).toBe("");
    expect(guarded.body).toContain("Café especial");
  });

  it("registra métricas internas", () => {
    runPromptLeakageFirewall(`<p>Não utilize uma estrutura genérica.</p>`, { internalInstructions: INTERNAL });
    const m = getFirewallMetrics();
    expect(m.generations).toBe(1);
    expect(m.fragmentsAnalyzed).toBeGreaterThan(0);
    expect(m.leaksDetected).toBeGreaterThan(0);
  });
});
