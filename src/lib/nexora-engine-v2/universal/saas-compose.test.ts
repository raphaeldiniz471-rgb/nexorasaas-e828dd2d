import { describe, expect, it, vi, beforeEach } from "vitest";
const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("./synthesis.server", () => ({ requestUniversalSynthesis: mock.request }));
import { composeSaasDashboard, repairSaasDesign } from "./saas-compose.server";
import { saasSynthesisIR, publicHomeId } from "./saas-bridge";
import { nativeSemanticPlan } from "../saas/semantic-contract";
import { parseRequirements } from "../structure";
import { compileSemanticApp, auditCompiledApp } from "../saas/visual-compiler";
import type { UniversalSynthesis } from "./synthesis";
const prompt = "Crie um SaaS Nexus. Vendas (Nome, Valor, Data, Status: Nova|Fechada|Cancelada). Dashboard com indicadores e gráficos. Tema escuro.";
const plan = nativeSemanticPlan(parseRequirements(prompt), prompt);
function pieces() {
  const ir = saasSynthesisIR(plan, "Nexus", prompt), id = ir.screens.find(s => s.blocks.includes("dashboard"))!.id;
  const node = (id: string, tag: "div" | "h1" | "a", text: string | null) => ({ id, tag, text, styles: [], mobile: [], children: [] as string[], binding: null as string | null, block: null, target: null as string | null });
  const dashboard: UniversalSynthesis = { version: "nexora.synthesis.v1", warnings: [], screens: [{ id, root: "root", nodes: [{ ...node("root", "div", null), children: ["title", "total"] }, node("title", "h1", "Visão de vendas"), { ...node("total", "div", null), binding: "total" }] }], bindings: [{ id: "total", kind: "metric", label: "Valor de vendas", format: "money", queries: [{ entity: "vendas", op: "sum", field: "valor", dateField: "data", filter: null, weight: 1 }], denominator: null, group: null, icon: "currency" }] };
  const page: UniversalSynthesis = { version: "nexora.synthesis.v1", warnings: [], bindings: [], screens: [{ id: publicHomeId(plan)!, root: "root", nodes: [{ ...node("root", "div", null), children: ["title", "cta"] }, node("title", "h1", "Vendas sob seu controle"), { ...node("cta", "a", "Criar minha conta"), target: ir.screens.find(s => s.blocks.includes("auth"))!.id }] }] };
  return { dashboard, page, html: compileSemanticApp({ brand: "Nexus", prompt, plan })! };
}
beforeEach(() => mock.request.mockReset());
describe("Checkpoint de composição SaaS", () => {
  it("a correção chama a IA uma vez para a tela afetada e preserva a outra composição", async () => {
    const f = pieces();
    mock.request.mockResolvedValueOnce({ ok: true, synthesis: f.dashboard });
    const a = await composeSaasDashboard(f.html, plan, prompt, "dashboard");
    if (!a.applied) throw Error(a.reason);
    mock.request.mockResolvedValueOnce({ ok: true, synthesis: f.page });
    const b = await composeSaasDashboard(a.html, plan, prompt, "presentation");
    if (!b.applied) throw Error(b.reason);
    const fixed = { ...f.dashboard, screens: f.dashboard.screens.map(s => ({ ...s, nodes: s.nodes.map(n => n.tag === "h1" ? { ...n, text: "Operação de vendas" } : n) })) };
    mock.request.mockResolvedValueOnce({ ok: true, synthesis: fixed });
    const r = await repairSaasDesign(b.html, plan, prompt, f.dashboard.screens[0]!.id, '[{"kind":"overflow","width":351}]', false, f.html);
    expect(mock.request).toHaveBeenCalledTimes(3);
    expect(mock.request.mock.calls[2]![0].screenIds).toEqual([f.dashboard.screens[0]!.id]);
    expect(r.applied).toBe(true); if (!r.applied) throw Error(r.reason);
    expect(r.html).toContain("Operação de vendas"); expect(r.html).toContain("Vendas sob seu controle");
    expect(auditCompiledApp(r.html, plan, prompt)).toEqual([]);
  });
  it("cada etapa faz uma chamada e a segunda preserva painel, fontes e script único", async () => {
    const f = pieces(); mock.request.mockResolvedValueOnce({ ok: true, synthesis: f.dashboard });
    const a = await composeSaasDashboard(f.html, plan, prompt, "dashboard");
    expect(a.applied).toBe(true); if (!a.applied) throw Error(a.reason);
    expect(mock.request).toHaveBeenCalledTimes(1);
    expect(mock.request.mock.calls[0]![0].ir.visual.theme).toBe("dark");
    mock.request.mockResolvedValueOnce({ ok: true, synthesis: f.page });
    const b = await composeSaasDashboard(a.html, plan, prompt, "presentation");
    expect(b.applied).toBe(true); if (!b.applied) throw Error(b.reason);
    expect(mock.request).toHaveBeenCalledTimes(2);
    expect(b.html).toContain("Visão de vendas"); expect(b.html).toContain("Vendas sob seu controle");
    expect(b.html.match(/id="nx-universal-synthesis"/g)).toHaveLength(1);
    expect(b.html.match(/id="nx-universal-bridge"/g)).toHaveLength(1);
    expect(auditCompiledApp(b.html, plan, prompt)).toEqual([]);
  });
  it("entrega a copy validada existente ao compositor, sem nova chamada de redação", async () => {
    const f = pieces(), copy = { eyebrow: "Vendas", headline: "Texto já aprovado", lead: "Organize suas vendas" };
    const html = f.html.replace(/(<script type="application\/json" id="nx-data">)([\s\S]*?)(<\/script>)/, (_, a, json, z) => a + JSON.stringify({ ...JSON.parse(json), commercialCopy: copy }) + z);
    mock.request.mockResolvedValueOnce({ ok: true, synthesis: f.page });
    expect((await composeSaasDashboard(html, plan, prompt, "presentation")).applied).toBe(true);
    expect(mock.request).toHaveBeenCalledTimes(1);
    expect(mock.request.mock.calls[0]![0].brief).toContain(copy.headline);
    expect(mock.request.mock.calls[0]![0].brief).toContain(copy.lead);
  });
  it("falha da apresentação não modifica o painel aceito nem repete inferência", async () => {
    const f = pieces(); mock.request.mockResolvedValueOnce({ ok: true, synthesis: f.dashboard });
    const a = await composeSaasDashboard(f.html, plan, prompt, "dashboard");
    if (!a.applied) throw Error(a.reason);
    mock.request.mockResolvedValueOnce({ ok: false, reason: "unavailable", issues: [] });
    expect(await composeSaasDashboard(a.html, plan, prompt, "presentation")).toEqual({ applied: false, reason: "unavailable" });
    expect(mock.request).toHaveBeenCalledTimes(2); expect(auditCompiledApp(a.html, plan, prompt)).toEqual([]);
  });
  it("chamada conjunta é sequencial, sem concorrência", async () => {
    const f = pieces(); let running = false;
    mock.request.mockImplementationOnce(async () => { running = true; await Promise.resolve(); running = false; return { ok: true, synthesis: f.dashboard }; });
    mock.request.mockImplementationOnce(async () => { expect(running).toBe(false); return { ok: true, synthesis: f.page }; });
    expect((await composeSaasDashboard(f.html, plan, prompt)).applied).toBe(true);
  });
});
