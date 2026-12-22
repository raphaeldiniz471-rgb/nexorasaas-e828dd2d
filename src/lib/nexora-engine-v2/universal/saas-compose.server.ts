/** Creator step: one composition call for the private dashboard of a compiled SaaS. Any failure keeps the native screen. */
import type { SemanticPlan } from "../saas/semantic-contract";
import { auditCompiledApp, visualTokens } from "../saas/visual-compiler";
import { applySaasSynthesis, isRequestCopy, publicClaimIssues, publicHomeId, saasSynthesisIR } from "./saas-bridge";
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
export async function composeSaasDashboard(html: string, plan: SemanticPlan, prompt: string, part: "dashboard" | "presentation" | "both" = "both"): Promise<ComposeResult> {
  try {
    const d = JSON.parse(html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}");
    if (typeof d.brand !== "string") return { applied: false, reason: "skipped" };
    const ir = saasSynthesisIR(plan, d.brand, prompt), home = publicHomeId(plan);
    // The composer is told the theme the compiled app really has (owner colours win over the generic reading).
    const tokens = visualTokens(prompt); ir.visual = { ...ir.visual, theme: tokens.mode, accent: tokens.primary };
    const dash = part !== "presentation" && ir.entities.length ? ir.screens.filter(s => s.blocks.includes("dashboard") && s.access !== "public").map(s => s.id).slice(0, 1) : [];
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
      const saved = d.universal?.composition as UniversalSynthesis | undefined;
      const keep = saved?.screens.filter(sc => !s.screens.some(n => n.id === sc.id)) ?? [];
      const keptBindings = new Set(keep.flatMap(sc => sc.nodes.flatMap(n => n.binding ? [n.binding] : [])));
      const merged = keep.length && saved ? { ...s, screens: [...keep, ...s.screens], bindings: [...saved.bindings.filter(b => keptBindings.has(b.id) && !s.bindings.some(n => n.id === b.id)), ...s.bindings], warnings: [...saved.warnings, ...s.warnings] } : s;
      const out = applySaasSynthesis(html, merged, plan, d.brand, prompt);
      if (out && !auditCompiledApp(out, plan, prompt).length) return { applied: true, html: out, warnings: s.warnings.slice(0, 12), parts: [...parts], pageSkip: (parts as readonly string[]).includes("presentation") ? null : pageSkip ?? (page ? "audit" : null), panelSkip: (parts as readonly string[]).includes("dashboard") ? null : panelSkip ?? (panel ? "audit" : null) };
    }
    return { applied: false, reason: a && !a.ok ? a.reason : b && !b.ok ? b.reason : "audit" };
  } catch { return { applied: false, reason: "invalid" }; }
}
