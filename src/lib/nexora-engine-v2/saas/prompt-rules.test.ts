import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { declaredEntities, parseRequirements } from "../structure";
import { inferAnatomy } from "./composition";
import { excludes, productPurpose } from "./prompt-rules";
import { nativeSemanticPlan, validateSemantic } from "./semantic-contract";
import { compileSemanticApp, auditCompiledApp, visualTokens } from "./visual-compiler";
import { runEngineV2 } from "../index";

export const CLINIC_PROMPT = `Crie o SaaS OmniClínica, sistema de gestão para clínicas de fisioterapia.
Tema escuro, azul-petróleo.
Não crie landing page, apresentação comercial, planos ou preços de assinatura.
1. Pacientes:
Campos: nome, CPF, telefone, nascimento, diagnóstico, convênio
Composição Master-Detail.
2. Prontuários:
Campos: paciente, data, queixa, conduta, evolução
Composição Timeline.
3. Atendimentos:
Campos: paciente, profissional, data, status, valor
Composição Kanban.
Colunas: "Agendado", "Em atendimento" e "Concluído"
4. Painel:
Contagem de pacientes e atendimentos. Soma dos valores dos Atendimentos.
Zero dados fictícios.`;
function needed<T>(v: T | null | undefined): T { if (v == null) throw new Error("Valor ausente"); return v; }

describe("leitor nativo fiel ao pedido", () => {
  it("marca declarada prevalece sobre opções entre aspas na criação completa", () => {
    const result = runEngineV2({ prompt: CLINIC_PROMPT, projectName: "Novo projeto" });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Geração recusada");
    const data = JSON.parse(result.html.split('id="nx-data">')[1]?.split('</script>')[0] ?? "{}");
    expect(data.brand).toBe("OmniClínica");
  });
  it("negações removem apenas apresentação e planos, preservando acesso e painel", () => {
    const r = parseRequirements(CLINIC_PROMPT);
    expect(r.routes.map((x) => x.path)).toEqual(["/conta", "/painel", "/pacientes", "/prontuarios", "/atendimentos"]);
    expect(excludes("Sem dados fictícios. Crie uma página de apresentação e planos.", "presentation")).toBe(false);
  });
  it("listas numeradas preservam as três entidades e os campos clínicos", () => {
    const r = parseRequirements(CLINIC_PROMPT);
    expect(r.entities.map((e) => e.slug)).toEqual(["pacientes", "prontuarios", "atendimentos"]);
    expect(r.entities.find((e) => e.slug === "prontuarios")?.fields.map((f) => [f.name, f.type])).toEqual([["paciente", "text"], ["data", "date"], ["queixa", "longtext"], ["conduta", "longtext"], ["evolucao", "longtext"]]);
  });
  it("composições explícitas não vazam entre telas", () => {
    expect(parseRequirements(CLINIC_PROMPT).entities.map((e) => inferAnatomy(e).view)).toEqual(["master_detail", "timeline", "kanban"]);
  });
  it("as três etapas clínicas são exatamente as do prompt", () => {
    expect(parseRequirements(CLINIC_PROMPT).entities.find((e) => e.slug === "atendimentos")?.fields.find((f) => f.name === "status")?.options).toEqual(["Agendado", "Em atendimento", "Concluído"]);
  });
  it("soma financeira aponta para atendimentos, sem inventar uma entidade Financeiro", () => {
    const r = parseRequirements(CLINIC_PROMPT);
    expect(r.dash).toEqual([{ entity: "atendimentos", kind: "sum_money", title: "Total · Atendimentos" }]);
    expect(r.entities.some((e) => e.slug === "lancamentos")).toBe(false);
  });
  it("uma declaração explícita não é substituída por campos do léxico", () => {
    const r = parseRequirements("SaaS. Pacientes (nome, queixa, data)");
    expect(r.entities[0]?.fields.map((f) => f.name)).toEqual(["nome", "queixa", "data"]);
  });
  it("exemplos de máquinas e explicação de vistoria não viram campos explícitos", () => {
    const p = "SaaS para locadora de máquinas pesadas (escavadeiras, pás carregadeiras, caminhões). Preciso de controle de frota por horímetro e status (disponível, em obra, em manutenção), checklists de vistoria (saída/devolução com fotos e itens checados).";
    expect(declaredEntities(p)).toEqual([]);
  });
  it("listas literais de campos e opções sobrevivem ao filtro de prosa", () => {
    const r = declaredEntities("SaaS para locadoras com Equipamentos (Nome, Horímetro, Status: Disponível/Em obra/Em manutenção). Vistorias (Máquina, Tipo: Saída/Devolução, Itens checados).");
    expect(r.map((e) => e.fields.map((f) => f.label))).toEqual([["Nome", "Horímetro", "Status"], ["Máquina", "Tipo", "Itens checados"]]);
    expect(r[1]?.fields[1]?.options).toEqual(["Saída", "Devolução"]);
  });
  it("status sem opções não inventa etapas", () => {
    expect(parseRequirements("SaaS. Tíquetes (assunto, status)").entities[0]?.fields.find((f) => f.name === "status")?.options).toBeUndefined();
  });
  it("campos em tópicos são lidos sem confundir instruções visuais", () => {
    expect(parseRequirements("SaaS.\nClientes:\n- Nome\n- E-mail\n- Telefone\nComposição Master-Detail.").entities[0]?.fields.map((f) => f.name)).toEqual(["nome", "e_mail", "telefone"]);
  });
  it("sem dados de receita ambíguos, não escolhe uma soma arbitrária", () => {
    expect(parseRequirements("SaaS. Recebimentos (nome, valor). Despesas (nome, custo). Painel com faturamento.").dash).toEqual([]);
  });
  it("apresentação nasce do objetivo e planos não são impostos", () => {
    const p = CLINIC_PROMPT.replace("Não crie landing page, apresentação comercial, planos ou preços de assinatura.", "Crie uma página de apresentação baseada no objetivo.");
    const r = parseRequirements(p), plan = nativeSemanticPlan(r, p);
    expect(r.routes.some((x) => x.path === "/")).toBe(true);
    expect(r.routes.some((x) => x.path === "/planos")).toBe(false);
    expect(productPurpose(p)).toBe("sistema de gestão para clínicas de fisioterapia");
    expect(plan.semantic.screens.find((x) => x.id === "sobre")?.blocks[0]?.text).toBe("sistema de gestão para clínicas de fisioterapia");
    expect(validateSemantic(plan.semantic, r, p)).toEqual([]);
  });
  it("compilador rejeita apresentação proibida mesmo se o contrato a incluir", () => {
    const r = parseRequirements(CLINIC_PROMPT), plan = nativeSemanticPlan(r, CLINIC_PROMPT);
    plan.semantic.screens.push({ id: "sobre", path: "/", label: "Apresentação", purpose: "Apresentação", kind: "presentation", access: "public", entity: null, fields: [], blocks: [], actions: [] });
    expect(compileSemanticApp({ brand: "OmniClínica", prompt: CLINIC_PROMPT, plan })).toBeNull();
  });
  it("fluxo compilado salva etapas exatas e calcula total a partir de registros reais locais", () => {
    const plan = nativeSemanticPlan(parseRequirements(CLINIC_PROMPT), CLINIC_PROMPT);
    const html = needed(compileSemanticApp({ brand: "OmniClínica", prompt: CLINIC_PROMPT, plan }));
    expect(auditCompiledApp(html, plan, CLINIC_PROMPT)).toEqual([]);
    const dom = new JSDOM(html, { url: "https://app.test/#s-ent_atendimentos", runScripts: "dangerously", beforeParse(w) { w.scrollTo = () => {}; } });
    const w = dom.window, d = w.document;
    needed(d.querySelector<HTMLButtonElement>('[data-nx-new="atendimentos"]')).click();
    const form = needed(d.querySelector<HTMLFormElement>("dialog form"));
    for (const [name, v] of Object.entries({ paciente: "Pessoa de teste", status: "Agendado", valor: "125,50" })) {
      const field = form.elements.namedItem(name);
      if (!(field instanceof w.HTMLInputElement || field instanceof w.HTMLSelectElement)) throw new Error(name);
      field.value = v;
    }
    form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    needed(d.querySelector<HTMLButtonElement>('[data-col="Agendado"] [data-nx-move]')).click();
    const rows = JSON.parse(w.localStorage.getItem("nx:omniclinica:atendimentos") ?? "[]") as Array<{ status: string; valor: number }>;
    expect(rows[0]?.status).toBe("Em atendimento"); expect(rows[0]?.valor).toBe(125.5);
    expect(d.querySelector('[data-kpi="atendimentos:sum_money"]')?.textContent).toMatch(/125,50/);
    expect(d.querySelector('[data-kpi="atendimentos:count"]')?.textContent).toBe("1");
    w.close();
  });
  it("lê opções por campo e o formato de tela de cada cadastro declarado em linha", () => {
    const es = declaredEntities(`Atrações (nome, tipo, status: Operando / Interditada).
Assinantes (nome, plano: Mensal / Anual / Família, valor mensal, status: Ativo / Inadimplente / Cancelado).
Manutenções (atração, custo, status: Aberta / Em execução / Concluída).

Manutenções em quadro por status. Assinantes em lista com ficha lateral.`);
    const of = (label: string) => es.find((e) => e.label === label);
    expect(of("Assinantes")?.fields.find((f) => f.label === "Plano")?.options).toEqual(["Mensal", "Anual", "Família"]);
    expect(of("Assinantes")?.fields.find((f) => f.label === "Status")?.options).toEqual(["Ativo", "Inadimplente", "Cancelado"]);
    expect(of("Assinantes")?.view).toBe("master_detail");
    expect(of("Manutenções")?.view).toBe("kanban");
    expect(of("Atrações")?.view).toBeUndefined(); // instrução de outro cadastro não vaza
  });
  it("usa a nuance e a segunda cor escritas pelo dono", () => {
    const t = visualTokens("SaaS para parque aquático. Cores: azul-piscina e coral.");
    expect(t.primary).toBe("#06b6d4");
    expect(t.accent).toBe("#ff6f61");
    expect(visualTokens("CRM azul").accent).toBeUndefined();
  });
});
