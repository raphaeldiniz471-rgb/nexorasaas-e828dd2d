import { describe, it, expect } from "vitest";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan } from "../saas/semantic-contract";
import { compileSemanticApp, auditCompiledApp } from "../saas/visual-compiler";
import { editCompiledApp } from "../saas/compiled-editor";
import { saasSynthesisIR, validateSaasSynthesis } from "./saas-bridge";
import { editSynthesis } from "./synthesis-edit";
import { expandSynthesisWire, parseWireCss, synthesisWireSchema } from "./synthesis-wire";
import type { UniversalSynthesis } from "./synthesis";

const prompt = "Crie um SaaS Nexus. Vendas (Nome, Valor, Data, Status: Nova|Fechada|Cancelada). Dashboard com indicadores e gráficos.";
const plan = nativeSemanticPlan(parseRequirements(prompt), prompt);
const ir = saasSynthesisIR(plan, "Nexus", prompt), dash = ir.screens.find(s => s.blocks.includes("dashboard"))!.id;
const node = (id: string, tag: string, o: Partial<UniversalSynthesis["screens"][number]["nodes"][number]> = {}) => ({ id, tag, text: null, styles: [], mobile: [], children: [], binding: null, block: null, target: null, ...o }) as UniversalSynthesis["screens"][number]["nodes"][number];
const q = { entity: "vendas", op: "sum" as const, field: "valor", dateField: "data", filter: null, weight: 1 as const };
function composition(): UniversalSynthesis {
  return { version: "nexora.synthesis.v1", warnings: [], screens: [{ id: dash, root: "root", nodes: [
    node("root", "div", { children: ["title", "kpis"] }), node("title", "h1", { text: "Painel" }),
    node("kpis", "section", { children: ["card1", "card2"] }),
    node("card1", "article", { children: ["c1t", "c1n", "c1v"], styles: [{ property: "padding", value: "20px" }] }), node("c1t", "h3", { text: "Valor de vendas" }), node("c1n", "small", { text: "Soma das vendas fechadas" }), node("c1v", "div", { binding: "total" }),
    node("card2", "article", { children: ["c2t", "c2v"] }), node("c2t", "h3", { text: "Quantidade" }), node("c2v", "div", { binding: "qtd" }),
  ] }], bindings: [
    { id: "total", kind: "metric", label: "Valor de vendas", format: "money", queries: [q], denominator: null, group: null, icon: "currency" },
    { id: "qtd", kind: "metric", label: "Quantidade", format: "number", queries: [{ ...q, op: "count", field: null }], denominator: null, group: null, icon: null },
  ] };
}
const read = (h: string) => JSON.parse(h.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)![1]!);

describe("Edição do painel composto pelo chat", () => {
  it("adiciona rosca por campo real copiando o cartão do próprio projeto", () => {
    const r = editSynthesis(composition(), ir, "Adicione um gráfico de rosca de Vendas por Status");
    expect(r.changes).toEqual(['"Vendas por Status" adicionado ao painel.']);
    const b = r.synthesis.bindings.at(-1)!;
    expect(b).toMatchObject({ kind: "donut", group: "status", format: "number" });
    const sc = r.synthesis.screens[0]!, card = sc.nodes.find(n => n.id === "chat_donut_1")!;
    expect(card.styles).toEqual([{ property: "padding", value: "20px" }]);
    expect(sc.nodes.find(n => n.id === "kpis")!.children).toContain("chat_donut_1");
    expect(sc.nodes.some(n => n.id.startsWith("chat_donut_1") && n.text === "Soma das vendas fechadas")).toBe(false);
    expect(validateSaasSynthesis(r.synthesis, plan, "Nexus", prompt).ok).toBe(true);
  });
  it("remove a peça com o cartão e mantém as demais", () => {
    const r = editSynthesis(composition(), ir, 'Remova o indicador "Quantidade"');
    expect(r.changes.length).toBe(1);
    expect(r.synthesis.bindings.map(b => b.id)).toEqual(["total"]);
    expect(r.synthesis.screens[0]!.nodes.some(n => n.id.startsWith("c2") || n.id === "card2")).toBe(false);
  });
  it("não inventa fonte: cadastro inexistente segue para os outros editores e campo ausente é recusado", () => {
    const a = editSynthesis(composition(), ir, "Adicione um gráfico de barras de Fornecedores por Cidade");
    expect(a.changes).toEqual([]); expect(a.rest).toContain("Fornecedores"); expect(a.synthesis).toEqual(composition());
    const b = editSynthesis(composition(), ir, "Adicione um funil de Vendas por Nome");
    expect(b.changes).toEqual([]); expect(b.missing.length).toBe(1); expect(b.synthesis).toEqual(composition()); // "Nome" não tem opções: nada é agrupado por suposição
  });
  it("não remove o último indicador do painel", () => {
    const one = editSynthesis(composition(), ir, 'Remova o indicador "Quantidade"').synthesis;
    const r = editSynthesis(one, ir, 'Remova o indicador "Valor de vendas"');
    expect(r.changes).toEqual([]); expect(r.missing.length).toBe(1); expect(r.synthesis).toEqual(one);
  });
  it("pelo chat: recompila auditado, preserva chave, tabelas e as consultas existentes", () => {
    const html = compileSemanticApp({ brand: "Nexus", prompt, plan, synthesis: composition() })!;
    const out = editCompiledApp(html, "Adicione um gráfico de linha de Valor de Vendas", null);
    expect(out.changes).toEqual(['"Valor · Vendas por Data" adicionado ao painel.']);
    expect(out.schema).toBeNull();
    expect(read(out.html).key).toBe(read(html).key); expect(read(out.html).tables).toEqual(read(html).tables);
    expect(read(out.html).universal.composition.bindings.slice(0, 2)).toEqual(read(html).universal.composition.bindings);
    expect(out.html).toContain('data-nu-bind="chat_line_1_b"');
    expect(auditCompiledApp(out.html, plan, prompt)).toEqual([]);
  });
});

describe("Formato compacto da composição", () => {
  it("árvore vira nós com ids estáveis e passa na mesma conferência", () => {
    const wire = { version: "nexora.synthesis.v1", warnings: [], bindings: composition().bindings.slice(0, 1), screens: [{ id: dash, tree: { t: "div", x: "", s: "display:grid;gap:16px", m: "", r: "", c: [{ t: "h1", x: "Painel", s: "", m: "", r: "", c: [] }, { t: "div", x: "", s: "padding:20px;position:fixed;color:#fff;background:url(x)", m: "padding:12px", r: "b:total", c: [] }] } }] };
    const full = expandSynthesisWire(wire) as UniversalSynthesis;
    expect(full.screens[0]!.nodes.map(n => n.id)).toEqual(["n0", "n1", "n2"]);
    expect(full.screens[0]!.nodes[2]).toMatchObject({ binding: "total", styles: [{ property: "padding", value: "20px" }], mobile: [{ property: "padding", value: "12px" }] });
    expect(validateSaasSynthesis(full, plan, "Nexus", prompt).ok).toBe(true);
  });
  it("declaração fora da lista é descartada e o formato antigo passa intacto", () => {
    expect(parseWireCss("position:absolute;gap:8px;gap:12px;color:red")).toEqual([{ property: "gap", value: "12px" }]);
    expect(expandSynthesisWire(composition())).toEqual(composition());
    expect(synthesisWireSchema([dash]).additionalProperties).toBe(false);
  });
});
