import { describe, expect, it } from "vitest";
import { normalizeSemanticPlan, nativeSemanticPlan, SEMANTIC_VERSION } from "./semantic-contract";
import { applySaasPlan } from "./apply-plan";
import { parseRequirements } from "../structure";

const prompt = "Clínica Horizonte. Pacientes (Nome, E-mail).";
const manifest = () => ({
  version: SEMANTIC_VERSION, intent: "saas",
  entities: [{ label: "Pacientes", singular: "Paciente", view: "table", fields: [
    { label: "Nome", type: "text", required: true, options: null },
    { label: "E-mail", type: "email", required: false, options: null },
  ] }], dashboard: [], questions: [],
  screens: [
    { id: "inicio", path: "/", label: "Início", purpose: "Apresentação", kind: "presentation", access: "public", entity: null, fields: [],
      blocks: [{ kind: "heading", text: "Clínica Horizonte", source: "user_prompt", evidence: "Clínica Horizonte." }],
      actions: [{ kind: "navigate", label: "Entrar", target: "pacientes" }] },
    { id: "pacientes", path: "/pacientes", label: "Pacientes", purpose: "Cadastro de pacientes", kind: "list", access: "authenticated", entity: "Pacientes", fields: ["Nome", "E-mail"], blocks: [],
      actions: [{ kind: "create", label: "Cadastrar paciente", target: null }] },
  ],
});

describe("contrato semântico v1", () => {
  it("preserva telas, conteúdo literal e campos do pedido", () => {
    const r = normalizeSemanticPlan(manifest(), prompt);
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error(r.issues.join("; "));
    expect(r.plan.requirements.entities[0]?.fields.map((f) => [f.label, f.type])).toEqual([["Nome", "text"], ["E-mail", "email"]]);
    expect(r.plan.semantic.screens.map((s) => s.path)).toEqual(["/", "/pacientes"]);
  });
  it("recusa CSS ou HTML mesmo em conteúdo e chaves adicionais", () => {
    const m = manifest();
    m.screens[0].blocks[0].text = "<script>alert(1)</script>";
    expect(normalizeSemanticPlan(m, prompt).ok).toBe(false);
    expect(normalizeSemanticPlan({ ...manifest(), css: "body{color:red}" }, prompt).ok).toBe(false);
  });
  it("recusa métricas e cadastros inventados no manifesto", () => {
    expect(normalizeSemanticPlan({ ...manifest(), records: [{ nome: "Camila" }] }, prompt).ok).toBe(false);
    expect(normalizeSemanticPlan({ ...manifest(), dashboard: [{ entity: "Pacientes", kind: "sum_money", title: "Receita" }] }, prompt).ok).toBe(false);
  });
  it("recusa destino de ação inexistente", () => {
    const m = manifest(); m.screens[0].actions[0].target = "ausente";
    expect(normalizeSemanticPlan(m, prompt).ok).toBe(false);
  });
  it("recusa campo fora da entidade", () => {
    const m = manifest(); m.screens[1].fields = ["Nome", "E-mail", "Saldo"];
    expect(normalizeSemanticPlan(m, prompt).ok).toBe(false);
  });
  it("não permite omitir um campo explicitamente solicitado pelo dono", () => {
    expect(normalizeSemanticPlan(manifest(), prompt.replace("Nome, E-mail", "Nome, E-mail, Telefone")).ok).toBe(false);
  });
  it("não permite trocar SaaS por outra intenção", () => {
    expect(normalizeSemanticPlan({ ...manifest(), intent: "website" }, prompt).ok).toBe(false);
  });
  it("recusa caminhos duplicados", () => {
    const m = manifest(); m.screens[1].path = "/";
    expect(normalizeSemanticPlan(m, prompt).ok).toBe(false);
  });
  it("não aceita texto público atribuído falsamente ao pedido ou ao enriquecimento", () => {
    const m = manifest(); m.screens[0].blocks[0].text = "Mais de 100 pacientes satisfeitos";
    m.screens[0].blocks[0].evidence = "Mais de 100 pacientes satisfeitos";
    expect(normalizeSemanticPlan(m, prompt).ok).toBe(false);
    m.screens[0].blocks[0].source = "inferred";
    expect(normalizeSemanticPlan(m, prompt).ok).toBe(false);
  });
  it("não permite tela pública de cadastro", () => {
    const m = manifest(); m.screens[1].access = "public";
    expect(normalizeSemanticPlan(m, prompt).ok).toBe(false);
  });
  it("formulário de autenticação nativo não autoriza submit genérico sem entidade", () => {
    const login = { id: "login", path: "/login", label: "Conta", purpose: "Acesso", kind: "auth", access: "public", entity: null, fields: [], blocks: [], actions: [{ kind: "submit", label: "Entrar", target: null }] };
    const m = { ...manifest(), screens: [...manifest().screens, login] };
    const rejected = normalizeSemanticPlan(m, prompt);
    expect(rejected).toEqual({ ok: false, issues: ["Ação sem cadastro válido: login"] });
    login.actions = [];
    expect(normalizeSemanticPlan(m, prompt).ok).toBe(true);
  });
  it("persistência preserva contrato no #nx-data sem alterar a execução existente", () => {
    const r = normalizeSemanticPlan(manifest(), prompt);
    if (!r.ok) throw new Error(r.issues.join("; "));
    const html = '<div data-app="saas"></div><script type="application/json" id="nx-data">{"brand":"Horizonte","views":[["painel","Painel"]]}</script>';
    const out = applySaasPlan(html, r.plan.requirements, { pacientes: "sx_demo_pacientes" }, r.plan.semantic, prompt);
    const match = out?.match(/id="nx-data">([\s\S]*?)<\/script>/);
    if (!match?.[1]) throw new Error("Contrato não salvo");
    const data = JSON.parse(match[1]);
    expect(data.semantic).toEqual(r.plan.semantic);
    expect(data.tables).toEqual({ pacientes: "sx_demo_pacientes" });
    expect(data.brand).toBe("Horizonte");
    expect(applySaasPlan(html, r.plan.requirements, null, { css: "unsafe" }, prompt)).toBeNull();
  });
  it("fallback usa requisitos existentes e não inventa conteúdo", () => {
    const req = parseRequirements(prompt);
    const plan = nativeSemanticPlan(req);
    expect(plan.requirements).toBe(req);
    expect(plan.semantic.screens.every((s) => s.blocks.length === 0)).toBe(true);
    expect(plan.semantic.version).toBe("nexora.semantic.v1");
  });
  it("normalização mantém a ficha explicitamente escolhida", () => {
    const m = manifest(); m.entities[0].view = "master_detail";
    const r = normalizeSemanticPlan(m, prompt);
    if (!r.ok) throw new Error(r.issues.join("; "));
    expect(r.plan.requirements.entities[0]?.view).toBe("master_detail");
  });
});