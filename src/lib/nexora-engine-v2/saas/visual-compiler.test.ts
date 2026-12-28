import { describe, expect, it } from "vitest";
import { auditCompiledApp, compileSemanticApp, visualTokens, compileVisualCss, resolveTokens } from "./visual-compiler";
import { nativeSemanticPlan, normalizeSemanticPlan, SEMANTIC_VERSION } from "./semantic-contract";
import { parseRequirements } from "../structure";

const prompt = "Clínica Horizonte. Pacientes (Nome, E-mail, Telefone). Agendamentos (Título, Data e hora, Status).";
const aiPlan = () => {
  const r = normalizeSemanticPlan({
    version: SEMANTIC_VERSION, intent: "saas", questions: [], dashboard: [],
    entities: [{ label: "Pacientes", singular: "Paciente", view: "table", fields: [
      { label: "Nome", type: "text", required: true, options: null }, { label: "E-mail", type: "email", required: false, options: null }] }],
    screens: [
      { id: "inicio", path: "/", label: "Início", purpose: "Texto inventado pela IA", kind: "presentation", access: "public", entity: null, fields: [],
        blocks: [{ kind: "heading", text: "Clínica Horizonte", source: "user_prompt", evidence: "Clínica Horizonte." }], actions: [{ kind: "navigate", label: "Acessar", target: "pacientes" }] },
      { id: "pacientes", path: "/pacientes", label: "Pacientes", purpose: "Cadastro", kind: "list", access: "authenticated", entity: "Pacientes", fields: ["Nome", "E-mail"], blocks: [], actions: [{ kind: "create", label: "Novo paciente", target: null }] },
      { id: "novo", path: "/pacientes/novo", label: "Novo paciente", purpose: "Cadastro", kind: "form", access: "authenticated", entity: "Pacientes", fields: [], blocks: [], actions: [{ kind: "submit", label: "Salvar paciente", target: null }] },
    ],
  }, "Clínica Horizonte. Pacientes (Nome, E-mail).");
  if (!r.ok) throw new Error(r.issues.join("; "));
  return r.plan;
};

describe("compilador visual nativo (etapa 2)", () => {
  it("compila todas as telas do contrato com links internos válidos, sem script nem estilo inline", () => {
    const plan = nativeSemanticPlan(parseRequirements(prompt));
    const html = compileSemanticApp({ brand: "Clínica Horizonte", prompt, plan })!;
    expect(html).toBeTruthy();
    expect(auditCompiledApp(html, plan, prompt)).toEqual([]);
    for (const s of plan.semantic.screens) expect(html).toContain(`id="s-${s.id}"`);
  });
  it("contrato inválido não é desenhado", () => {
    const plan = aiPlan();
    const broken = { ...plan, semantic: { ...plan.semantic, screens: plan.semantic.screens.map((s) => ({ ...s, entity: "Inexistente" })) } };
    expect(compileSemanticApp({ brand: "X", prompt, plan: broken })).toBeNull();
  });
  it("tela pública mostra só conteúdo literal do pedido e nenhum registro de demonstração", () => {
    const p = "Clínica Horizonte. Pacientes (Nome, E-mail).";
    const html = compileSemanticApp({ brand: "Clínica Horizonte", prompt: p, plan: aiPlan() })!;
    const visible = html.replace(/<script[\s\S]*<\/script>/, "");
    expect(visible).not.toContain("Texto inventado pela IA");
    expect(html).not.toMatch(/"seeds"|Camila Nogueira|Grupo Horizonte/);
    expect(html).toContain('href="#s-novo">Novo paciente');
    expect(html).toContain(">Salvar paciente</button>");
  });
  it("sem menu declarado, expõe etapas reais de um cadastro sem criar dados ou campos", () => {
    const p = "Pedidos (Cliente, Valor, Quantidade, Status: Aberto/Pago/Entregue).";
    const plan = nativeSemanticPlan(parseRequirements(p), p);
    const html = compileSemanticApp({ brand: "Central", prompt: p, plan })!;
    expect(auditCompiledApp(html, plan, p)).toEqual([]);
    expect(html).toContain("Etapas · Pedidos");
    expect(html).toContain('data-nx-view="queue"');
    expect(html).not.toMatch(/"seeds"|Exemplo 1/);
  });
  it("cadastro que já nasce em quadro de etapas não ganha tela duplicada", () => {
    const p = "Chamados (Assunto, Status: Aberto/Em atendimento/Resolvido).";
    const html = compileSemanticApp({ brand: "Central", prompt: p, plan: nativeSemanticPlan(parseRequirements(p), p) })!;
    expect(html).not.toContain("Etapas · Chamados");
  });
  it("menu declarado pelo dono não recebe telas extras", () => {
    const p = "Pedidos (Cliente, Valor, Quantidade, Status: Aberto/Pago/Entregue).\nTelas: Pedidos";
    const html = compileSemanticApp({ brand: "Central", prompt: p, plan: nativeSemanticPlan(parseRequirements(p), p) })!;
    expect(html).not.toContain("Etapas · Pedidos");
  });
  it("cor e tema citados no pedido prevalecem sobre o padrão do nicho", () => {
    expect(visualTokens("clínica de pacientes").primary).toBe("#0f766e");
    expect(visualTokens("clínica de pacientes com botões azul").primary).not.toBe("#0f766e");
    expect(visualTokens("clínica de pacientes, tema escuro").mode).toBe("dark");
    expect(visualTokens("crm de vendas com tema claro").mode).toBe("light");
  });
  it("separa fundo grafite de azul e verde declarados pelo dono", () => {
    const t = visualTokens("Design executivo dark premium (fundo grafite escuro #0b0d11, detalhes em azul elétrico #2563eb e verde esmeralda #10b981).");
    expect(t).toMatchObject({ mode: "dark", background: "#0b0d11", primary: "#2563eb", accent: "#10b981" });
    expect(compileVisualCss(t).palette).toContain("--nx-bg:#0B0D11");
    expect(resolveTokens("Fundo escuro #0b0d11, detalhes #2563eb", { mode: "light" }).background).toBeUndefined();
  });
  it("fundo com a cor entre parênteses e cor de cartão nunca viram a cor dos botões", () => {
    const t = visualTokens("Estética visual: Dark executivo, fundo grafite profundo (#0a0e17), cartões com bordas sutis e translúcidas (#111827), destaques em azul royal (#2563eb) e verde esmeralda (#10b981).");
    expect(t).toMatchObject({ mode: "dark", background: "#0a0e17", primary: "#2563eb", accent: "#10b981" });
  });
  it("fundo branco explícito permanece claro", () => {
    const t = visualTokens("Clínica com fundo branco #ffffff e botões #0f766e.");
    expect(t).toMatchObject({ mode: "light", background: "#ffffff", primary: "#0f766e" });
  });
  it("texto do dono é escapado", () => {
    const plan = nativeSemanticPlan(parseRequirements(prompt));
    const html = compileSemanticApp({ brand: "<img src=x onerror=alert(1)>", prompt, plan })!;
    expect(html).not.toContain("<img src=x");
    expect(auditCompiledApp(html, plan, prompt)).toEqual([]);
  });
});
