import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan } from "../saas/semantic-contract";
import { compileSemanticApp, auditCompiledApp } from "../saas/visual-compiler";
import { editCompiledApp } from "../saas/compiled-editor";
import { saasSynthesisIR, validateSaasSynthesis } from "./saas-bridge";
import type { UniversalSynthesis } from "./synthesis";
const prompt = "Crie um SaaS Nexus. Vendas (Nome, Valor, Data, Status: Nova|Fechada|Cancelada). Dashboard com indicadores e gráficos.";
const plan = nativeSemanticPlan(parseRequirements(prompt), prompt);
function composition(): UniversalSynthesis {
 const ir = saasSynthesisIR(plan, "Nexus", prompt), screen = ir.screens.find(s => s.blocks.includes("dashboard"))!;
 return { version: "nexora.synthesis.v1", warnings: [], screens: [{ id: screen.id, root: "root", nodes: [
 { id: "root", tag: "div", text: null, styles: [], mobile: [], children: ["title", "total"], binding: null, block: null },
 { id: "title", tag: "h1", text: "Análise financeira", styles: [], mobile: [], children: [], binding: null, block: null },
 { id: "total", tag: "div", text: null, styles: [], mobile: [], children: [], binding: "total", block: null }
 ] }], bindings: [{ id: "total", kind: "metric", label: "Valor de vendas", format: "money", queries: [{ entity: "vendas", op: "sum", field: "valor", dateField: "data", filter: null, weight: 1 }], denominator: null, group: null, icon: "currency" }] };
}
function build() { const html = compileSemanticApp({ brand: "Nexus", prompt, plan, synthesis: composition() }); expect(html).not.toBeNull(); return html!; }
function boot() { const dom = new JSDOM(build(), { url: "https://test.local", runScripts: "outside-only" }); for (const script of dom.window.document.querySelectorAll('script:not([type])')) dom.window.eval(script.textContent!); return dom; }
describe("Síntese sobre executor SaaS canônico", () => {
 it("compila mantendo entrada, formulários e a auditoria estrita", () => { const html = build(); expect(html).toContain("data-nx-auth"); expect(html).toContain("data-nx-form"); expect(html).toContain("data-nx-universal"); expect(auditCompiledApp(html, plan, prompt)).toEqual([]); });
 it("soma em centavos a partir do mesmo store (sem novo armazenamento)", () => { const dom = boot(); const store = (dom.window as any).nxStore; expect(store).toBeDefined(); expect(store.put("vendas", { id: "a", nome: "Contrato", valor: 1250.5, data: "2026-12-10", status: "Nova" })).toBe(true); dom.window.dispatchEvent(new dom.window.Event("hashchange")); expect(dom.window.document.querySelector('[data-nu-value="total"]')?.textContent).toMatch(/1\.250,50/); dom.window.close(); });
 it("não aceita fontes privadas em uma apresentação", () => { const s = composition(); s.screens[0]!.id = saasSynthesisIR(plan, "Nexus", prompt).screens.find(s => s.access === "public")!.id; expect(validateSaasSynthesis(s, plan, "Nexus", prompt).ok).toBe(false); });
 it("recusa executor alterado e projeção de fontes forjada", () => { const html = build(); expect(auditCompiledApp(html.replace('<script id="nx-universal-synthesis">', '<script id="nx-universal-synthesis">alert(1);'), plan, prompt).length).toBeGreaterThan(0); expect(auditCompiledApp(html.replace('"mode":"canonical_store"', '"mode":"runtime_local"'), plan, prompt).length).toBeGreaterThan(0); });
 it("edição de cor preserva a árvore, fonte e script", () => { const html = build(), out = editCompiledApp(html, "Mude a cor principal para verde", "#16a34a"); expect(out.changes.length).toBeGreaterThan(0); expect(out.html).toContain('data-nx-universal'); expect(auditCompiledApp(out.html, plan, prompt)).toEqual([]); });
});
