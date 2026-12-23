import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan } from "../saas/semantic-contract";
import { compileSemanticApp, auditCompiledApp } from "../saas/visual-compiler";
import { editCompiledApp } from "../saas/compiled-editor";
import { guardCompiledVisualEdit } from "../saas/visual-edit-guard";
import { saasSynthesisIR, validateSaasSynthesis, publicHomeId, publicClaimIssues, isRequestCopy } from "./saas-bridge";
import type { UniversalSynthesis } from "./synthesis";
const prompt = "Crie um SaaS Nexus. Vendas (Nome, Valor, Data, Status: Nova|Fechada|Cancelada). Dashboard com indicadores e gráficos.";
const plan = nativeSemanticPlan(parseRequirements(prompt), prompt);
function composition(): UniversalSynthesis {
 const ir = saasSynthesisIR(plan, "Nexus", prompt), screen = ir.screens.find(s => s.blocks.includes("dashboard"))!;
 return { version: "nexora.synthesis.v1", warnings: [], screens: [{ id: screen.id, root: "root", nodes: [
 { id: "root", tag: "div", text: null, styles: [], mobile: [], children: ["title", "total"], binding: null, block: null, target: null },
 { id: "title", tag: "h1", text: "Análise financeira", styles: [], mobile: [], children: [], binding: null, block: null, target: null },
 { id: "total", tag: "div", text: null, styles: [], mobile: [], children: [], binding: "total", block: null, target: null }
 ] }], bindings: [{ id: "total", kind: "metric", label: "Valor de vendas", format: "money", queries: [{ entity: "vendas", op: "sum", field: "valor", dateField: "data", filter: null, weight: 1 }], denominator: null, group: null, icon: "currency" }] };
}
function build() { const html = compileSemanticApp({ brand: "Nexus", prompt, plan, synthesis: composition() }); expect(html).not.toBeNull(); return html!; }
function boot() { const dom = new JSDOM(build(), { url: "https://test.local", runScripts: "outside-only" }); dom.window.scrollTo = () => {}; for (const script of dom.window.document.querySelectorAll('script:not([type])')) dom.window.eval(script.textContent!); return dom; }
describe("Síntese sobre executor SaaS canônico", () => {
 it("compila mantendo entrada, formulários e a auditoria estrita", () => { const html = build(); expect(html).toContain("data-nx-auth"); expect(html).toContain('data-entity="vendas"'); expect(html).toContain("data-nx-universal"); expect(auditCompiledApp(html, plan, prompt)).toEqual([]); });
 it("soma em centavos a partir do mesmo store (sem novo armazenamento)", async () => { const dom = boot(); const store = (dom.window as any).nxStore; expect(store).toBeDefined(); expect(store.put("vendas", { id: "a", nome: "Contrato", valor: 1250.5, data: "2026-12-10", status: "Nova" })).toBe(true); dom.window.dispatchEvent(new dom.window.Event("hashchange")); expect(dom.window.document.querySelector('[data-nu-value="total"]')?.textContent).toMatch(/1\.250,50/); await Promise.resolve(); dom.window.close(); });
 it("não aceita fontes privadas em uma apresentação", () => { const s = composition(); s.screens[0]!.id = saasSynthesisIR(plan, "Nexus", prompt).screens.find(s => s.access === "public")!.id; expect(validateSaasSynthesis(s, plan, "Nexus", prompt).ok).toBe(false); });
 it("recusa executor alterado e projeção de fontes forjada", () => { const html = build(); expect(auditCompiledApp(html.replace('<script id="nx-universal-synthesis">', '<script id="nx-universal-synthesis">alert(1);'), plan, prompt).length).toBeGreaterThan(0); expect(auditCompiledApp(html.replace('"mode":"canonical_store"', '"mode":"runtime_local"'), plan, prompt).length).toBeGreaterThan(0); });
 it("reordenar telas mantém o identificador do painel", () => { const before = saasSynthesisIR(plan, "Nexus", prompt).screens.find(s => s.blocks[0] === "dashboard")!.id; const reordered = { ...plan, semantic: { ...plan.semantic, screens: [...plan.semantic.screens].reverse() } }; expect(saasSynthesisIR(reordered, "Nexus", prompt).screens.find(s => s.blocks[0] === "dashboard")!.id).toBe(before); expect(validateSaasSynthesis(composition(), reordered, "Nexus", prompt).ok).toBe(true); });
 it("ferramenta visual preserva metadados e recusa script ou fontes trocadas", () => { const html = build(); expect(() => guardCompiledVisualEdit(html.replace('content="Nexus"', 'content="Apresentação"'), html)).not.toThrow(); expect(() => guardCompiledVisualEdit(html.replace('"mode":"canonical_store"', '"mode":"runtime_local"'), html)).toThrow(); });
 it("chat renomeia só o indicador e preserva sua consulta e as tabelas", () => { const html = build(), out = editCompiledApp(html, 'Mude o título do indicador "Valor de vendas" para "Vendas do período"', null); expect(out.changes.length).toBeGreaterThan(0); expect(out.html).toContain("Vendas do período"); const read = (h: string) => JSON.parse(h.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)![1]!); expect(read(out.html).universal.composition.bindings[0].queries).toEqual(read(html).universal.composition.bindings[0].queries); expect(read(out.html).tables).toEqual(read(html).tables); expect(auditCompiledApp(out.html, plan, prompt)).toEqual([]); });
 it("edição de cor preserva a árvore, fonte e script", () => { const html = build(), out = editCompiledApp(html, "Mude a cor principal para verde", "#16a34a"); expect(out.changes.length).toBeGreaterThan(0); expect(out.html).toContain('data-nx-universal'); expect(auditCompiledApp(out.html, plan, prompt)).toEqual([]); });
 it("apresentação pública composta: mantém cabeçalho/rodapé nativos, CTA real e some a maquete", () => {
  const ir = saasSynthesisIR(plan, "Nexus", prompt), home = publicHomeId(plan)!, auth = ir.screens.find(s => s.blocks.includes("auth"))!.id;
  const s = composition(); s.screens.push({ id: home, root: "root", nodes: [
   { id: "root", tag: "section", text: null, styles: [], mobile: [], children: ["t", "cta"], binding: null, block: null, target: null },
   { id: "t", tag: "h1", text: "Nexus fecha suas vendas sem planilha", styles: [], mobile: [], children: [], binding: null, block: null, target: null },
   { id: "cta", tag: "a", text: "Criar minha conta", styles: [], mobile: [], children: [], binding: null, block: null, target: auth } ] });
  const html = compileSemanticApp({ brand: "Nexus", prompt, plan, synthesis: s })!;
  expect(html).toContain("nx-free-public"); expect(html).toContain("Nexus fecha suas vendas sem planilha"); expect(html).toContain("nx-public-footer"); expect(html).not.toContain(`<main class="nx-hero`);
  expect(html).toMatch(/class="nuf-cta" href="#s-[^"]+"/); expect(auditCompiledApp(html, plan, prompt)).toEqual([]);
  // Capa gerada nunca entra na página composta; foto anexada pelo dono continua.
  const made = compileSemanticApp({ brand: "Nexus", prompt, plan, synthesis: s, cover: "/api/public/site-image?path=p%2Fv2-visual-hero.png" })!, own = compileSemanticApp({ brand: "Nexus", prompt, plan, synthesis: s, cover: "/api/public/site-image?path=p%2Ffoto-do-dono.png" })!;
  expect(made).not.toContain('class="nx-free-cover"'); expect(own).toContain('class="nx-free-cover"'); expect(auditCompiledApp(made, plan, prompt)).toEqual([]);
  expect(auditCompiledApp(html.replace("fecha suas vendas", "dobra suas vendas"), plan, prompt).length).toBeGreaterThan(0);
  const renamed = editCompiledApp(html, 'Mude o nome para "Orbit"', null); expect(renamed.html).toContain("Orbit fecha suas vendas sem planilha"); expect(auditCompiledApp(renamed.html, plan, prompt)).toEqual([]);
  const priv = composition(); priv.screens.push({ ...s.screens[1]!, nodes: s.screens[1]!.nodes.map(n => n.id === "cta" ? { ...n, target: ir.screens.find(x => x.blocks.includes("dashboard"))!.id } : n) });
  expect(validateSaasSynthesis(priv, plan, "Nexus", prompt).ok).toBe(false);
 });
 it("copy pública sem base no pedido é recusada; o que o dono escreveu passa", () => {
  expect(publicClaimIssues(["Aumente 40% suas vendas", "Mais de 500 clientes", "R$ 49 por mês"], prompt).length).toBe(3);
  expect(publicClaimIssues(["Planos a partir de R$ 49"], prompt + " Plano Pro R$ 49")).toEqual([]);
  expect(publicClaimIssues(["Organize suas vendas em um só lugar"], prompt)).toEqual([]);
  expect(isRequestCopy("Crie um SaaS chamado Nexus para vendas")).toBe(true); expect(isRequestCopy("Criar conta")).toBe(false); expect(isRequestCopy("Crie sua conta grátis")).toBe(false);
 });
});
