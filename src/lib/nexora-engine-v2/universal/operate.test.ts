import { describe, expect, it, vi, beforeEach } from "vitest";
const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("./synthesis.server", () => ({ requestUniversalSynthesis: mock.request }));
import { composeSaasOperate } from "./saas-compose.server";
import { expandOperateWire } from "./operate-wire";
import { operateScreenIds, saasSynthesisIR, validateSaasSynthesis, withoutOperateScreens } from "./saas-bridge";
import { validateSynthesis, type UniversalSynthesis } from "./synthesis";
import { nativeSemanticPlan } from "../saas/semantic-contract";
import { parseRequirements } from "../structure";
import { compileSemanticApp, auditCompiledApp } from "../saas/visual-compiler";
const prompt = "Crie um SaaS Nexus. Clientes (Nome, Email). Vendas (Nome, Valor, Data, Status: Nova|Fechada|Cancelada). Dashboard com indicadores e gráficos. Tema escuro.";
const plan = nativeSemanticPlan(parseRequirements(prompt), prompt);
const html = compileSemanticApp({ brand: "Nexus", prompt, plan })!;
const ids = operateScreenIds(html, plan);
const count = (id: string, entity: string) => ({ id, kind: "metric", label: "Total", format: "number", queries: [{ entity, op: "count", field: null, dateField: null, filter: null, weight: 1 }], denominator: null, group: null, icon: null });
const wire = (over: Record<string, unknown[]> = {}) => ({ version: "nexora.synthesis.v1", warnings: [], tree: { t: "div", x: "", s: "display:grid;gap:16px", m: "", r: "", c: [
  { t: "h1", x: "{titulo}", s: "", m: "", r: "", c: [] }, { t: "p", x: "{resumo}", s: "", m: "", r: "", c: [] },
  { t: "div", x: "", s: "display:grid", m: "", r: "", c: [{ t: "div", x: "", s: "padding:16px", m: "", r: "", c: [{ t: "div", x: "", s: "", m: "", r: "b:total", c: [] }] }, { t: "div", x: "", s: "padding:16px", m: "", r: "", c: [{ t: "div", x: "", s: "", m: "", r: "b:etapas", c: [] }] }] },
  { t: "div", x: "", s: "", m: "", r: "k:records", c: [] }] },
  screens: ids.map(id => ({ id, title: `Trabalho ${id}`, lead: id.includes("vendas") ? "Acompanhe cada venda." : "", bindings: over[id] ?? [count("total", id.replace("ent_", "")), ...(id.includes("vendas") ? [{ id: "etapas", kind: "donut", label: "Por status", format: "number", queries: [{ entity: "vendas", op: "count", field: null, dateField: null, filter: null, weight: 1 }], denominator: null, group: "status", icon: null }] : [])] })) });
const expanded = (over?: Record<string, unknown[]>) => validateSynthesis(expandOperateWire(wire(over)), saasSynthesisIR(plan, "Nexus", prompt));
beforeEach(() => mock.request.mockReset());
describe("Telas de trabalho compostas", () => {
  it("um desenho vira uma tela por cadastro; lugar sem fonte some com o cartão", () => {
    expect(ids).toEqual(["ent_clientes", "ent_vendas"]);
    const r = expanded(); if (!r.ok) throw Error(r.issues.join("|"));
    const [clientes, vendas] = r.synthesis.screens;
    expect(clientes!.nodes.filter(n => n.binding)).toHaveLength(1); expect(vendas!.nodes.filter(n => n.binding)).toHaveLength(2);
    expect(clientes!.nodes.some(n => n.tag === "p")).toBe(false); expect(vendas!.nodes.find(n => n.tag === "p")?.text).toBe("Acompanhe cada venda.");
    expect(vendas!.nodes.length - clientes!.nodes.length).toBe(3);
    expect(r.synthesis.bindings.map(b => b.id)).toEqual(["ent_clientes-total", "ent_vendas-total", "ent_vendas-etapas"]);
  });
  it("recusa indicador de outro cadastro, controle e tela sem indicador", () => {
    const other = expanded({ ent_clientes: [count("total", "vendas")] }); if (!other.ok) throw Error("estrutura");
    expect(validateSaasSynthesis(other.synthesis, plan, "Nexus", prompt).ok).toBe(false);
    const control = expanded({ ent_clientes: [{ ...count("total", "clientes"), kind: "search", queries: [] }] }); if (!control.ok) throw Error("estrutura");
    expect(validateSaasSynthesis(control.synthesis, plan, "Nexus", prompt).ok).toBe(false);
    expect(expanded({ ent_clientes: [] }).ok).toBe(false);
  });
  it("mantém a área nativa inteira, passa na auditoria e reaplicar não aninha", async () => {
    const r = expanded(); if (!r.ok) throw Error("estrutura");
    mock.request.mockResolvedValueOnce({ ok: true, synthesis: r.synthesis });
    const a = await composeSaasOperate(html, plan, prompt); if (!a.applied) throw Error(a.reason);
    expect(mock.request).toHaveBeenCalledTimes(1);
    for (const e of ["clientes", "vendas"]) { expect(a.html.split(`data-nx-list="${e}"`)).toHaveLength(html.split(`data-nx-list="${e}"`).length); expect(a.html.split(`data-nx-q="${e}"`)).toHaveLength(2); }
    expect(a.html).toContain("Trabalho ent_vendas"); expect(auditCompiledApp(a.html, plan, prompt)).toEqual([]);
    const again = compileSemanticApp({ brand: "Nexus", prompt, plan, synthesis: r.synthesis })!;
    expect(again.match(/<!--nx-native-->/g)).toHaveLength(2); expect(auditCompiledApp(again, plan, prompt)).toEqual([]);
    expect(auditCompiledApp(a.html.replace('data-nx-list="vendas"', 'data-nx-list="vendas" data-x="1"><!--nx-native--><i'), plan, prompt)).not.toEqual([]);
    expect(operateScreenIds(a.html, plan)).toEqual([]);
    expect(withoutOperateScreens(r.synthesis, plan, "Nexus", prompt)).toBeNull();
  });
  it("falha da composição mantém os cadastros nativos, sem nova chamada", async () => {
    mock.request.mockResolvedValueOnce({ ok: false, reason: "unavailable", issues: [] });
    expect(await composeSaasOperate(html, plan, prompt)).toEqual({ applied: false, reason: "unavailable" });
    expect(mock.request).toHaveBeenCalledTimes(1);
  });
});
