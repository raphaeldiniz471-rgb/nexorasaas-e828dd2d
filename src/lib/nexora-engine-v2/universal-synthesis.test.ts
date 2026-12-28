import { describe, it, expect, vi } from "vitest";
import { JSDOM } from "jsdom";
import { buildUniversalIR } from "./ir/builder";
import { compileUniversalProject } from "./universal-compiler";
import { validateSynthesis, type FreeBinding, type UniversalSynthesis } from "./universal/synthesis";
import { computeSynthesis } from "./universal/synthesis-data";
import { SYNTHESIS_RUNTIME } from "./universal/synthesis-runtime";

const PROMPT = "Crie um SaaS chamado Nexus. Vendas (Nome, Valor, Data, Status: Prospecção|Contato|Proposta|Negociação|Fechamento). Dashboard com gráficos e indicadores.";
export function testIR() { return buildUniversalIR({ prompt: PROMPT, brand: "Nexus" }); }
export function testSynthesis(): UniversalSynthesis {
  const q = { entity: "vendas", op: "sum" as const, field: "valor", dateField: "data", filter: null, weight: 1 as const };
  const make = (id: string, kind: FreeBinding["kind"], label: string, queries: FreeBinding["queries"], group: string | null = null): FreeBinding => ({ id, kind, label, format: queries[0]?.op === "sum" ? "money" : "number", queries, group, denominator: null, icon: id === "total" ? "currency" : null });
  const bindings = [make("total", "metric", "Faturamento", [q]), make("volume", "metric", "Vendas realizadas", [{ ...q, op: "count", field: null }]), make("trend", "area", "Desempenho Financeiro", [q]), make("distribution", "donut", "Distribuição por etapa", [{ ...q, op: "count", field: null }], "status"), make("pipeline", "funnel", "Funil de Vendas", [{ ...q, op: "count", field: null }], "status"), make("recent", "activity", "Atividades Recentes", [{ ...q, op: "count", field: null }]), make("search", "search", "Pesquisar nos registros", []), make("period", "period", "Período", []), make("export", "export", "Exportar indicadores", [])];
  const node = (id: string, children: string[] = [], binding: string | null = null) => ({ id, tag: "div" as const, text: null, styles: [], mobile: [], children, binding, block: null, target: null });
  return { version: "nexora.synthesis.v1", warnings: [], bindings, screens: [{ id: "dashboard", root: "root", nodes: [node("root", ["title", ...bindings.map(b => b.id)]), { ...node("title"), tag: "h1", text: "Dashboard Nexus" }, ...bindings.map(b => node(b.id, [], b.id))] }] };
}
function compile(synthesis = testSynthesis(), privatePreview = true) {
  const out = compileUniversalProject({ ir: testIR(), synthesis, runtime: { projectKey: "nexus", privatePreview }, design: { shell: "sidebar" } });
  if (!out.ok) throw new Error(out.issues.join("; "));
  return out.project;
}
function boot(storage: Record<string, string> = {}) {
  const dom = new JSDOM(compile().screens.find(s => s.id === "dashboard")!.html, { url: "https://test.local", runScripts: "outside-only" });
  for (const [k, v] of Object.entries(storage)) dom.window.localStorage.setItem(k, v);
  const errors: string[] = []; dom.window.addEventListener("error", e => errors.push(e.message));
  for (const script of dom.window.document.querySelectorAll("script:not([type])")) dom.window.eval(script.textContent!);
  return { dom, doc: dom.window.document, errors };
}
const records = [{ id: "a", at: 1, v: { nome: "Contrato A", valor: 123450, data: "2026-12-01", status: "Proposta" } }, { id: "b", at: 2, v: { nome: "Contrato B", valor: 2000, data: "2026-12-10", status: "Fechamento" } }];
const range = { from: "", to: "", search: "" };

describe("Síntese Universal — código livre de apresentação, autoridade nativa", () => {
  it("aceita composição com campos reais e não muda o contrato", () => { const ir = testIR(), before = JSON.stringify(ir); expect(validateSynthesis(testSynthesis(), ir).ok).toBe(true); expect(JSON.stringify(ir)).toBe(before); });
  it.each(["url(https://evil.test/x)", "red;position:fixed", "var(--private-token)", "expression(alert(1))", "#000000", "</style><script>alert(1)</script>"])("recusa CSS hostil %s", value => { const s = testSynthesis(); s.screens[0].nodes[0].styles = [{ property: "background", value }]; expect(validateSynthesis(s, testIR()).ok).toBe(false); });
  it("recusa ciclos e nós desconectados", () => { const s = testSynthesis(); s.screens[0].nodes[0].children.push("root"); expect(validateSynthesis(s, testIR()).ok).toBe(false); });
  it("recusa fontes, campos e opções inexistentes", () => { for (const mutate of [(b: FreeBinding) => b.queries[0].entity = "senhas", (b: FreeBinding) => b.queries[0].field = "segredo", (b: FreeBinding) => b.queries[0].filter = { field: "status", value: "Inventado" }]) { const s = testSynthesis(); mutate(s.bindings[0]); expect(validateSynthesis(s, testIR()).ok).toBe(false); } });
  it("recusa soma sem unidade, datas inexistentes e percentual sem denominador", () => { for (const mutate of [(b: FreeBinding) => b.format = "number", (b: FreeBinding) => b.queries[0].dateField = "nome", (b: FreeBinding) => b.format = "percent"]) { const s = testSynthesis(); mutate(s.bindings[0]); expect(validateSynthesis(s, testIR()).ok).toBe(false); } });
  it("não permite fonte privada em tela pública", () => { const ir = testIR(); ir.screens.find(s => s.id === "dashboard")!.access = "public"; expect(validateSynthesis(testSynthesis(), ir).ok).toBe(false); });
  it("preserva portão privado sem conteúdo, consultas ou executor", () => { const page = compile(testSynthesis(), false).screens.find(s => s.id === "dashboard")!; expect(page.protected).toBe(true); expect(page.html).not.toContain("data-nu-bind"); expect(page.html).not.toContain("nx-universal-synthesis"); expect(page.html).not.toContain('"synthesis"'); });
  it("escapa texto hostil sem emitir scripts do modelo", () => { const s = testSynthesis(); s.screens[0].nodes[1].text = '<script>window.hacked=1</script>'; const html = compile(s).screens.find(s => s.id === "dashboard")!.html; expect(html).toContain("&lt;script&gt;"); const doc = new JSDOM(html).window.document; expect([...doc.querySelectorAll("script")].map(s => s.id)).toEqual(["nx-data", "nx-universal-runtime", "nx-universal-synthesis"]); });
  it("soma em centavos e filtra datas reais", () => { const b = testSynthesis().bindings[0]; expect(computeSynthesis(b, { vendas: records }, {}, range).value).toBe(125450); expect(computeSynthesis(b, { vendas: records }, {}, { ...range, from: "2026-12-05" }).value).toBe(2000); });
  it("pesquisa dados reais antes de somar", () => { expect(computeSynthesis(testSynthesis().bindings[0], { vendas: records }, {}, { ...range, search: "Contrato A" }).value).toBe(123450); });
  it("preserva categorias vazias e conta etapas sem alterar opções", () => { const r = computeSynthesis(testSynthesis().bindings[4], { vendas: records }, { "vendas.status": ["Prospecção", "Contato", "Proposta", "Negociação", "Fechamento"] }, range); expect(r.groups.map(g => g.value)).toEqual([0, 0, 1, 0, 1]); });
  it("séries usam datas/valores reais e não desenham curva fictícia", () => { const r = computeSynthesis(testSynthesis().bindings[2], { vendas: records }, {}, range); expect(r.series[0].points).toEqual([{ label: "2026-12-01", value: 123450 }, { label: "2026-12-10", value: 2000 }]); expect(computeSynthesis(testSynthesis().bindings[2], {}, {}, range).series[0].points).toEqual([]); });
  it("recusa números não seguros sem declarar sucesso", () => { const r = computeSynthesis(testSynthesis().bindings[0], { vendas: [{ id: "bad", v: { valor: Number.MAX_SAFE_INTEGER + 1 } }] }, {}, range); expect(r.value).toBeNull(); expect(r.error).toBe(true); });
  it("não inventa percentual quando falta base", () => { const b: FreeBinding = { ...testSynthesis().bindings[1], format: "percent", denominator: { ...testSynthesis().bindings[1].queries[0] } }; expect(computeSynthesis(b, {}, {}, range).value).toBeNull(); b.queries[0].filter = { field: "status", value: "Fechamento" }; expect(computeSynthesis(b, { vendas: records }, {}, range).value).toBe(50); });
  it("runtime vazio monta SVG acessível, sem linhas fictícias", () => { const { doc, errors } = boot(); expect(errors).toEqual([]); expect(doc.documentElement.getAttribute("data-nu-synthesis")).toBe("ready"); expect(doc.querySelector('[data-nu-value="total"]')?.textContent).toMatch(/0,00/); expect(doc.querySelectorAll('[data-nu-bind="trend"] path')).toHaveLength(0); expect(doc.querySelectorAll("svg[role=img]")).toHaveLength(2); });
  it("runtime recebe registros e redesenha soma, gráfico e atividade", () => { const { dom, doc, errors } = boot({ "nxu:nexus:rec:vendas": JSON.stringify(records) }); expect(errors).toEqual([]); expect(doc.querySelector('[data-nu-value="total"]')?.textContent).toMatch(/1\.254,50/); expect(doc.querySelectorAll('[data-nu-bind="trend"] circle')).toHaveLength(2); expect(doc.querySelector('[data-nu-bind="recent"]')?.textContent).toContain("Contrato B"); dom.window.document.dispatchEvent(new dom.window.CustomEvent("nx-universal-change", { detail: { key: "nexus", records: { vendas: records.slice(1) } } })); expect(doc.querySelector('[data-nu-value="total"]')?.textContent).toMatch(/20,00/); });
  it("runtime filtra por busca e datas", () => { const { dom, doc } = boot({ "nxu:nexus:rec:vendas": JSON.stringify(records) }); const input = doc.querySelector<HTMLInputElement>('input[type=search]')!; input.value = "Contrato A"; input.dispatchEvent(new dom.window.Event("input")); expect(doc.querySelector('[data-nu-value="volume"]')?.textContent).toBe("1"); input.value = ""; input.dispatchEvent(new dom.window.Event("input")); const from = doc.querySelector<HTMLInputElement>('[aria-label="Início do período"]')!; from.value = "2026-12-05"; from.dispatchEvent(new dom.window.Event("change")); expect(doc.querySelector('[data-nu-value="total"]')?.textContent).toMatch(/20,00/); });
  it("nenhum código da IA tem autoridade de execução", () => { expect(SYNTHESIS_RUNTIME).not.toMatch(/innerHTML|new Function|eval\(|fetch\(/); expect(SYNTHESIS_RUNTIME).not.toContain("COMPUTE_PLACEHOLDER"); });
});

describe("Acabamento calculado, nunca inventado", () => {
  it("mini-curva usa só somas diárias reais e some sem data, com taxa ou com um só dia", () => {
    const [total, volume] = testSynthesis().bindings;
    expect(computeSynthesis(total!, { vendas: records }, {}, range).spark).toEqual([123450, 2000]);
    expect(computeSynthesis(total!, { vendas: records.slice(0, 1) }, {}, range).spark).toEqual([]);
    expect(computeSynthesis({ ...volume!, queries: volume!.queries.map(q => ({ ...q, dateField: null })) }, { vendas: records }, {}, range).spark).toEqual([]);
    expect(computeSynthesis(total!, { vendas: [...records, { id: "c", at: 3, v: { nome: "X", valor: "12", data: "2026-12-11", status: "Proposta" } }] as never }, {}, range).spark).toEqual([]);
  });
  it("variação compara com a janela anterior de mesmo tamanho e some sem base", () => { const b = testSynthesis().bindings[0]; const r = computeSynthesis(b, { vendas: records }, {}, { from: "2026-12-06", to: "2026-12-10", search: "" }); expect(r.value).toBe(2000); expect(r.previous).toBe(123450); expect(computeSynthesis(b, { vendas: records }, {}, range).previous).toBeNull(); expect(computeSynthesis(b, { vendas: records }, {}, { from: "2026-12-01", to: "2026-12-10", search: "" }).previous).toBeNull(); });
  it("curva suave passa pelos pontos reais, com ícone escolhido e sem selo de variação sem período", () => { const more = [...records, { id: "c", at: 3, v: { nome: "Contrato C", valor: 50000, data: "2026-12-05", status: "Contato" } }]; const { doc, errors } = boot({ "nxu:nexus:rec:vendas": JSON.stringify(more) }); expect(errors).toEqual([]); const paths = [...doc.querySelectorAll('[data-nu-bind="trend"] path')].map(p => p.getAttribute("d")!); expect(paths.some(d => / C/.test(d))).toBe(true); expect(doc.querySelectorAll('[data-nu-bind="trend"] circle')).toHaveLength(3); expect(doc.querySelector('[data-nu-bind="trend"] linearGradient')).not.toBeNull(); expect(doc.querySelector('[data-nu-bind="total"] .nuf-ico svg')).not.toBeNull(); expect(doc.querySelector('[data-nu-bind="volume"] .nuf-ico')).toBeNull(); expect(doc.querySelector("[data-nu-delta]")).toBeNull(); });
  it("atalho de período recalcula e funil mostra participação real", () => { const { doc } = boot({ "nxu:nexus:rec:vendas": JSON.stringify(records) }); const all = [...doc.querySelectorAll<HTMLButtonElement>(".nuf-presets button")]; expect(all.map(b => b.textContent)).toEqual(["Hoje", "7 dias", "30 dias", "Mês", "Ano", "Tudo"]); all[0]!.click(); expect(doc.querySelector('[data-nu-value="volume"]')?.textContent).toBe("0"); all[5]!.click(); expect(doc.querySelector('[data-nu-value="volume"]')?.textContent).toBe("2"); expect(doc.querySelector('[data-nu-bind="pipeline"]')?.textContent).toContain("50% do total"); });
  it("contrato antigo sem ícone continua válido", () => { const s = JSON.parse(JSON.stringify(testSynthesis())); for (const b of s.bindings) delete b.icon; expect(validateSynthesis(s, testIR()).ok).toBe(true); });
  it("pedido de gestão sem jargão SaaS ganha cadastros", () => { const ir = buildUniversalIR({ prompt: "Quero um sistema para minha clínica odontológica. Pacientes (Nome, Telefone, Data de nascimento). Consultas (Paciente, Data, Status: Agendada|Realizada|Cancelada)." }); expect(ir.entities.map(e => e.slug)).toEqual(expect.arrayContaining(["pacientes", "consultas"])); });
});

describe("Identificadores visuais não alteram chaves de dados", () => {
  it("aceita hífen em nós visuais com referência intacta", () => { const s = testSynthesis(); s.screens[0].nodes[0].id = "root-layout"; s.screens[0].root = "root-layout"; expect(validateSynthesis(s, testIR()).ok).toBe(true); });
  it("recusa o mesmo vínculo repetido em uma tela", () => { const s = testSynthesis(); s.screens[0].nodes.find(n => n.id === "volume")!.binding = "total"; expect(validateSynthesis(s, testIR()).ok).toBe(false); });
});

describe("Preservação dos executores nativos", () => {
  it("composição de cadastro mantém o formulário e salva registro no executor original", () => {
    const s = testSynthesis(); s.screens.push({ id: "vendas", root: "form_root", nodes: [
      { id: "form_root", tag: "div", text: null, styles: [], mobile: [], children: ["form_title", "native_records"], binding: null, block: null, target: null },
      { id: "form_title", tag: "h1", text: "Vendas", styles: [], mobile: [], children: [], binding: null, block: null, target: null },
      { id: "native_records", tag: "div", text: null, styles: [], mobile: [], children: [], binding: null, block: "records", target: null },
    ] });
    const html = compile(s).screens.find(s => s.id === "vendas")!.html;
    const dom = new JSDOM(html, { url: "https://test.local", runScripts: "outside-only" });
    for (const script of dom.window.document.querySelectorAll("script:not([type])")) dom.window.eval(script.textContent!);
    const doc = dom.window.document; doc.querySelector<HTMLInputElement>('[name="nome"]')!.value = "Venda pelo núcleo"; doc.querySelector<HTMLInputElement>('[name="valor"]')!.value = "1234.50"; doc.querySelector<HTMLButtonElement>('[data-nx-action="save_record"]')!.click();
    const records = JSON.parse(dom.window.localStorage.getItem("nxu:nexus:rec:vendas")!); expect(records[0].v.nome).toBe("Venda pelo núcleo"); expect(records[0].v.valor).toBe(123450);
  });
  it("não permite remover cadastro nativo ou substituir por encaixe falso", () => { const s = testSynthesis(); s.screens[0].id = "vendas"; expect(validateSynthesis(s, testIR()).ok).toBe(false); });
});

describe("Shell nativa não duplica navegação inerte da IA", () => {
  it("remove só trilho sem encaixes e preserva todos os vínculos", async () => { const { removeDuplicateSynthesisRail } = await import("./universal/synthesis"); const s = testSynthesis(); const root = s.screens[0].nodes[0]; root.id = "content"; s.screens[0].root = "outer"; s.screens[0].nodes.push({ ...root, id: "outer", children: ["rail", "content"], styles: [{ property: "grid-template-columns", value: "220px minmax(0,1fr)" }] }, { ...root, id: "rail", tag: "aside", text: "Nexus", children: [] }); const fixed = removeDuplicateSynthesisRail(s); expect(fixed.screens[0].nodes.some(n => n.id === "rail")).toBe(false); expect(fixed.bindings).toEqual(s.bindings); expect(validateSynthesis(fixed, testIR()).ok).toBe(true); });
});

describe("Limites e datas de cálculos", () => {
  it("não soma várias fontes além do limite seguro", () => { const b = testSynthesis().bindings[0]; b.queries.push({ ...b.queries[0] }); const r = computeSynthesis(b, { vendas: [{ id: "a", v: { valor: Number.MAX_SAFE_INTEGER } }] }, {}, range); expect(r.error).toBe(true); expect(r.value).toBeNull(); });
  it("atividade com data explícita segue a data do campo, não ordem de criação", () => { const b = testSynthesis().bindings.find(b => b.kind === "activity")!; const r = computeSynthesis(b, { vendas: [{ id: "first", at: 100, v: { data: "2026-12-12" } }, { id: "later", at: 200, v: { data: "2026-12-01" } }] }, {}, range); expect(r.activity.map(a => a.id)).toEqual(["first", "later"]); });
});
