import { describe, expect, it } from "vitest";
import { applySaasSynthesis, saasSynthesisIR, shellLabels } from "./saas-bridge";
import { nativeNav, shellIssues, type Shell } from "./saas-shell";
import { nativeSemanticPlan } from "../saas/semantic-contract";
import { parseRequirements } from "../structure";
import { compileSemanticApp, auditCompiledApp } from "../saas/visual-compiler";
import type { UniversalSynthesis } from "./synthesis";
import { editCompiledApp } from "../saas/compiled-editor";

const prompt = "Crie um SaaS Nexus. Vendas (Nome, Valor, Data, Status: Nova|Fechada|Cancelada). Clientes (Nome, Email). Dashboard com indicadores e gráficos. Tema escuro.";
const plan = nativeSemanticPlan(parseRequirements(prompt), prompt);
const html = compileSemanticApp({ brand: "Nexus", prompt, plan })!;
const ir = saasSynthesisIR(plan, "Nexus", prompt), dash = ir.screens.find(s => s.blocks.includes("dashboard") && !s.blocks.includes("records"))!.id;
const node = (id: string, tag: "div" | "h1" | "a" | "aside" | "span", text: string | null = null) => ({ id, tag, text, styles: [] as Array<{ property: "display" | "grid-template-columns"; value: string }>, mobile: [], children: [] as string[], binding: null as string | null, block: null, target: null as string | null });
const base: UniversalSynthesis = { version: "nexora.synthesis.v1", warnings: [], screens: [{ id: dash, root: "root", nodes: [{ ...node("root", "div"), children: ["title", "total"] }, node("title", "h1", "Visão de vendas"), { ...node("total", "div"), binding: "total" }] }], bindings: [{ id: "total", kind: "metric", label: "Valor de vendas", format: "money", queries: [{ entity: "vendas", op: "sum", field: "valor", dateField: null, filter: null, weight: 1 }], denominator: null, group: null, icon: null }] };
const nav = nativeNav(html.slice(html.lastIndexOf("<section", html.indexOf('class="nx-screen nx-ws'))))!, hrefs = nav.hrefs;
const targets = hrefs.map(h => ({ id: h.slice(3).replace(/-/g, "_"), label: nav.labels.get(h)! }));
function shell(skip = 0): Shell {
  const links = targets.slice(skip).map((t, i) => ({ ...node(`sh${4 + i}`, "a", t.label), target: t.id }));
  return { root: "sh0", nodes: [{ ...node("sh0", "div"), styles: [{ property: "display", value: "grid" }, { property: "grid-template-columns", value: "220px minmax(0,1fr)" }], children: ["sh1", "sh3"] }, { ...node("sh1", "aside"), children: ["sh2", "sh90"] }, node("sh2", "span", "Nexus"), { ...node("sh3", "div"), slot: "main" }, { ...node("sh90", "div"), children: links.map(l => l.id) }, ...links].map(n => n.id === "sh90" ? { ...n, id: "sh99" } : n).map(n => ({ ...n, children: n.children.map(c => c === "sh90" ? "sh99" : c) })) } as Shell;
}

describe("Casca livre do SaaS", () => {
  it("envolve cada tela privada, mantém o conteúdo nativo e marca a tela atual", () => {
    expect(hrefs.length).toBeGreaterThan(1);
    const out = applySaasSynthesis(html, { ...base, shell: shell() }, plan, "Nexus", prompt)!;
    expect(out).toContain('class="nu-shell"');
    expect(out).not.toContain('<aside class="nx-side">');
    expect(auditCompiledApp(out, plan, prompt)).toEqual([]);
    const count = (s: string, v: string) => s.split(v).length - 1;
    expect(count(out, 'class="nu-shell"')).toBe(count(html, '<aside class="nx-side">'));
    expect(count(out, ' aria-current="page"')).toBe(count(html, ' aria-current="page"'));
    expect(count(out, 'data-nx-who')).toBe(count(applySaasSynthesis(html, base, plan, "Nexus", prompt)!, 'data-nx-who'));
    expect(out).toContain('role="navigation" aria-label="Telas"');
    // The saved frame cannot be altered outside the validated tree.
    expect(out).toContain('class="nuf-sh2">Nexus');
    expect(auditCompiledApp(out.replace('class="nuf-sh2">Nexus', 'class="nuf-sh2">Outro'), plan, prompt).length).toBeGreaterThan(0);
  });
  it("menu que não cobre todas as telas é descartado sozinho; o painel composto fica", () => {
    const out = applySaasSynthesis(html, { ...base, shell: shell(1) }, plan, "Nexus", prompt)!;
    expect(out).not.toContain('class="nu-shell"');
    expect(out).toContain('<aside class="nx-side">');
    expect(out).toContain(`data-nx-universal="${dash}"`);
    expect(JSON.parse(out.match(/id="nx-data">([\s\S]*?)<\/script>/)![1]!).universal.composition.shell).toBeUndefined();
    expect(auditCompiledApp(out, plan, prompt)).toEqual([]);
  });
  it("recusa dados, título de tela, texto com número, nome trocado e menu misturado à tela", () => {
    const ok = shell(), labels = shellLabels(plan, ok), edit = (f: (s: Shell) => void) => { const s: Shell = JSON.parse(JSON.stringify(ok)); f(s); return shellIssues(s, labels, "Nexus").length; };
    expect(shellIssues(ok, labels, "Nexus")).toEqual([]);
    expect(edit(s => { s.nodes[2]!.tag = "h1"; })).toBeGreaterThan(0);
    expect(edit(s => { s.nodes[2]!.binding = "total"; })).toBeGreaterThan(0);
    expect(edit(s => { s.nodes[2]!.text = "500 clientes"; })).toBeGreaterThan(0);
    expect(edit(s => { s.nodes.find(n => n.target)!.text = "Outro nome"; })).toBeGreaterThan(0);
    expect(edit(s => { s.nodes[0]!.children = ["sh1"]; s.nodes[4]!.children.push("sh3"); })).toBeGreaterThan(0);
    expect(edit(s => { s.nodes[0]!.styles.push({ property: "background" as never, value: "url(x)" }); })).toBeGreaterThan(0);
  });
  it("edição de nome preserva o desenho e uma nova tela retorna só o menu à navegação nativa", () => {
    const composed = applySaasSynthesis(html, { ...base, shell: shell() }, plan, "Nexus", prompt)!;
    const metric = editCompiledApp(composed, "adicione contagem de Clientes", null);
    expect(metric.changes.join(" ")).toContain("adicionado ao painel");
    expect(metric.html).toContain('class="nu-shell"');
    const renamed = editCompiledApp(composed, "mude o nome do sistema para NexusNovo", null);
    expect(renamed.renamedTo).toBe("NexusNovo");
    expect(renamed.html).toContain('class="nuf-sh2">NexusNovo');
    expect(renamed.html).toContain('class="nu-shell"');
    const added = editCompiledApp(composed, "adicione a tela Fornecedores com Nome e Email", null);
    expect(added.changes.join(" ")).toContain("Fornecedores");
    expect(added.html).not.toContain('class="nu-shell"');
    expect(added.html).toContain('<aside class="nx-side">');
    expect(added.missing.join(" ")).toContain("menu voltou");
    expect(added.html).toContain(`data-nx-universal="${dash}"`);
  });
  it("auditoria recusa remoção da restrição do dono e SVG alterado", () => {
    const out = applySaasSynthesis(html, { ...base, shell: shell() }, plan, "Nexus", prompt)!;
    expect(out).toContain('href="#s-nx-accounts" data-nx-aud="owner"');
    expect(auditCompiledApp(out.replace('href="#s-nx-accounts" data-nx-aud="owner"', 'href="#s-nx-accounts"'), plan, prompt)).toContain("Visibilidade do menu divergente.");
    const at = out.indexOf('class="nu-shell"'), svg = out.indexOf('<svg', at), end = out.indexOf('</svg>', svg) + 6;
    const changed = out.slice(0, svg) + '<svg><script>bad</script></svg>' + out.slice(end);
    expect(auditCompiledApp(changed, plan, prompt)).toContain("Ícone da casca divergente.");
  });

});
