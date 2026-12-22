/** Creator step: one composition call for the private dashboard of a compiled SaaS. Any failure keeps the native screen. */
import type { SemanticPlan } from "../saas/semantic-contract";
import { auditCompiledApp, visualTokens } from "../saas/visual-compiler";
import { applySaasSynthesis, isRequestCopy, operateScreenIds, publicClaimIssues, publicHomeId, saasSynthesisIR } from "./saas-bridge";
import { expandOperateWire, operateWireSchema } from "./operate-wire";
import type { UniversalSynthesis } from "./synthesis";
import { requestUniversalSynthesis } from "./synthesis.server";

export type ComposeResult = { applied: true; html: string; warnings: string[]; parts: string[]; pageSkip: string | null; panelSkip: string | null } | { applied: false; reason: string };
/** Sales page brief: real modules and real navigation only; the frame (brand, pages, sign-in, footer) is native. */
function publicBrief(plan: SemanticPlan, ir: ReturnType<typeof saasSynthesisIR>): string {
  const nav = ir.screens.filter(s => s.access === "public" || s.blocks.includes("auth")).map(s => `${s.id} = ${s.blocks.includes("auth") ? "criar conta / entrar" : s.label}`).join("; ");
  return `APRESENTAÇÃO PÚBLICA (página de vendas deste produto): cabeçalho com marca, páginas e Entrar e o rodapé já existem — não os repita. Componha do zero a abertura com a proposta de valor, o que o sistema resolve, como se usa e a chamada final, na forma, ordem e quantidade que ESTE produto pede; sem maquete de aparelho e sem repetir estrutura de outro projeto. Fale do resultado para quem usa, não de campos de cadastro. Texto de página que o dono ditou (título, slogan) aparece literal; a instrução do pedido (\"Crie um SaaS…\") nunca vira texto da página.
Módulos reais (únicas funções que a copy pode citar): ${plan.requirements.entities.map(e => e.label).join(", ")}.
Proibido: preço, plano, percentual, quantidade de clientes, depoimento, selo de segurança, integração ou função fora do contrato. bindings é [] e nenhum nó usa b: ou k:.
Telas que EXISTEM no produto e são alvos válidos de navegação, mesmo fora da lista de telas selecionadas (t a com r g:<id>): ${nav}. Inclua CTA para criar conta quando essa tela existir. Avisos só sobre esta página.`;
}
/** Earlier accepted screens and exactly the sources they use are kept; the new part never discards them. */
function mergeSaved(saved: UniversalSynthesis | undefined, s: UniversalSynthesis): UniversalSynthesis {
  const keep = saved?.screens.filter(sc => !s.screens.some(n => n.id === sc.id)) ?? [];
  const keptBindings = new Set(keep.flatMap(sc => sc.nodes.flatMap(n => n.binding ? [n.binding] : [])));
  return keep.length && saved ? { ...s, screens: [...keep, ...s.screens], bindings: [...saved.bindings.filter(b => keptBindings.has(b.id) && !s.bindings.some(n => n.id === b.id)), ...s.bindings], warnings: [...saved.warnings, ...s.warnings] } : s;
}
const operateBrief = (wide: string[]) => `TELAS DE TRABALHO — formato próprio desta chamada (substitui "screens com tree" e "bindings" na raiz): devolva UMA árvore em tree, o desenho que todas as telas de cadastro DESTE projeto compartilham, e em screens, para cada tela selecionada: title (título próprio e curto da tela), lead (uma frase de orientação para quem trabalha nela, ou "") e bindings (os indicadores daquela tela).
A árvore tem exatamente um h1 com x "{titulo}"; use "{resumo}" onde a frase entra; não escreva outro texto que só sirva a um cadastro.
Exatamente um nó r "k:records" (t div, x "", c []): é a área nativa com busca, filtro, lista ou quadro, formulário e ações. Não desenhe busca, tabela, botões nem formulário.
Nós r "b:<id curto>" são lugares de indicador. Cada tela preenche os lugares que fizerem sentido com um vínculo de MESMO id em seus bindings; lugar sem vínculo naquela tela desaparece junto com o cartão, então cada cartão de indicador contém só o nó do vínculo.
Cada tela precisa de pelo menos um vínculo; todos leem só o cadastro da própria tela (entitySlug). Tipos aceitos: metric, donut, bars, funnel, area, line. Sem search, period, export, activity ou navegação.
Escolha a silhueta pela natureza deste negócio (faixa de números, coluna de análise ao lado da lista, cabeçalho editorial…), diferente do painel e sem moldura em volta da área nativa. O nome do cadastro já aparece na barra do topo: title diz o trabalho feito ali (nunca só o nome do cadastro).
As telas terão quantidades diferentes de indicadores: use grades que se ajustam sozinhas (repeat(auto-fit,minmax(…,1fr))) para que lugares removidos não deixem buraco, e não reserve coluna fixa para um lugar que pode sumir.${wide.length ? `\nNestas telas a área nativa é um quadro de colunas por etapa e precisa da largura inteira (nada ao lado dela): ${wide.join(", ")}. Como o desenho é único, mantenha a área nativa em largura inteira.` : ""}
No celular tudo em uma coluna e a área nativa na largura inteira. Avisos só sobre estas telas.`;
/** Creator step: one call draws this project's working screens around their untouched native record areas. Failure keeps them native. */
export async function composeSaasOperate(html: string, plan: SemanticPlan, prompt: string): Promise<ComposeResult> {
  try {
    const d = JSON.parse(html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}");
    if (typeof d.brand !== "string") return { applied: false, reason: "skipped" };
    const ir = saasSynthesisIR(plan, d.brand, prompt), ids = operateScreenIds(html, plan);
    if (!ids.length) return { applied: false, reason: "no_screens" };
    const tokens = visualTokens(prompt); ir.visual = { ...ir.visual, theme: tokens.mode, accent: tokens.primary };
    // Fact from the compiled screens, not a preference: boards scroll sideways when squeezed.
    const wide = plan.semantic.screens.filter(n => ids.includes(n.id.replace(/-/g, "_")) && html.slice(html.indexOf(`<section id="s-${n.id}"`)).split('<section id="s-')[1]?.includes("data-nx-kb=")).map(n => n.id.replace(/-/g, "_"));
    const r = await requestUniversalSynthesis({ prompt, ir, screenIds: ids, brief: operateBrief(wide), wire: { schema: operateWireSchema, expand: expandOperateWire } });
    if (!r.ok) return { applied: false, reason: r.reason };
    const out = applySaasSynthesis(html, mergeSaved(d.universal?.composition as UniversalSynthesis | undefined, r.synthesis), plan, d.brand, prompt);
    if (!out || auditCompiledApp(out, plan, prompt).length) return { applied: false, reason: "audit" };
    return { applied: true, html: out, warnings: r.synthesis.warnings.slice(0, 12), parts: ["operate"], pageSkip: null, panelSkip: null };
  } catch { return { applied: false, reason: "invalid" }; }
}
export async function composeSaasDashboard(html: string, plan: SemanticPlan, prompt: string, part: "dashboard" | "presentation" | "both" = "both"): Promise<ComposeResult> {
  try {
    const d = JSON.parse(html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}");
    if (typeof d.brand !== "string") return { applied: false, reason: "skipped" };
    const ir = saasSynthesisIR(plan, d.brand, prompt), home = publicHomeId(plan);
    // The composer is told the theme the compiled app really has (owner colours win over the generic reading).
    const tokens = visualTokens(prompt); ir.visual = { ...ir.visual, theme: tokens.mode, accent: tokens.primary };
    const dash = part !== "presentation" && ir.entities.length ? ir.screens.filter(s => s.blocks.includes("dashboard") && !s.blocks.includes("records") && s.access !== "public").map(s => s.id).slice(0, 1) : [];
    const pageHome = part !== "dashboard" ? home : null;
    if (!dash.length && !pageHome) return { applied: false, reason: "no_dashboard" };
    // The Creator selects one part per checkpoint; other callers run sequentially, never competing for inference slots.
    const a = dash.length ? await requestUniversalSynthesis({ prompt, ir, screenIds: dash }) : null;
    const b = pageHome ? await requestUniversalSynthesis({ prompt, ir, screenIds: [pageHome], brief: publicBrief(plan, ir) }) : null;
    const panel = a?.ok ? a.synthesis : null;
    // Native acceptance of the sales page: no unbacked claim, no request sentence as copy, and a real way into the account.
    const auth = ir.screens.find(s => s.blocks.includes("auth"))?.id, nodes = b?.ok ? b.synthesis.screens.flatMap(s => s.nodes) : [];
    // Fixed category only: why the sales page stayed native (never provider text or copy).
    const pageSkip = !pageHome ? null : !b ? "unavailable" : !b.ok ? b.reason : publicClaimIssues(nodes.map(n => n.text ?? ""), prompt).length ? "claims" : nodes.some(n => isRequestCopy(n.text ?? "")) ? "request_copy" : auth && !nodes.some(n => n.target === auth) ? "no_signup" : null;
    const page = b?.ok && !pageSkip ? b.synthesis : null;
    // Fixed category only: why the dashboard stayed native.
    const panelSkip = !dash.length || panel ? null : a && !a.ok ? a.reason : "unavailable";
    const both: UniversalSynthesis | null = panel && page ? { ...panel, screens: [...panel.screens, ...page.screens], warnings: [...panel.warnings, ...page.warnings] } : null;
    for (const [s, parts] of [[both, ["dashboard", "presentation"]], [panel, ["dashboard"]], [page, ["presentation"]]] as const) {
      if (!s) continue;
      // Preserve an accepted earlier part; the second checkpoint does not call or discard it again.
      const merged = mergeSaved(d.universal?.composition as UniversalSynthesis | undefined, s);
      const out = applySaasSynthesis(html, merged, plan, d.brand, prompt);
      if (out && !auditCompiledApp(out, plan, prompt).length) return { applied: true, html: out, warnings: s.warnings.slice(0, 12), parts: [...parts], pageSkip: (parts as readonly string[]).includes("presentation") ? null : pageSkip ?? (page ? "audit" : null), panelSkip: (parts as readonly string[]).includes("dashboard") ? null : panelSkip ?? (panel ? "audit" : null) };
    }
    return { applied: false, reason: a && !a.ok ? a.reason : b && !b.ok ? b.reason : "audit" };
  } catch { return { applied: false, reason: "invalid" }; }
}
