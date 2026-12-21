/** Creator step: one composition call for the private dashboard of a compiled SaaS. Any failure keeps the native screen. */
import type { SemanticPlan } from "../saas/semantic-contract";
import { auditCompiledApp } from "../saas/visual-compiler";
import { applySaasSynthesis, publicClaimIssues, publicHomeId, saasSynthesisIR } from "./saas-bridge";
import type { UniversalSynthesis } from "./synthesis";
import { requestUniversalSynthesis } from "./synthesis.server";

export type ComposeResult = { applied: true; html: string; warnings: string[]; parts: string[] } | { applied: false; reason: string };
/** Sales page brief: real modules and real navigation only; the frame (brand, pages, sign-in, footer) is native. */
function publicBrief(plan: SemanticPlan, ir: ReturnType<typeof saasSynthesisIR>): string {
  const nav = ir.screens.filter(s => s.access === "public" || s.blocks.includes("auth")).map(s => `${s.id} = ${s.blocks.includes("auth") ? "criar conta / entrar" : s.label}`).join("; ");
  return `APRESENTAÇÃO PÚBLICA (página de vendas deste produto): cabeçalho com marca, páginas e Entrar e o rodapé já existem — não os repita. Componha do zero a abertura com a proposta de valor, o que o sistema resolve, como se usa e a chamada final, na forma, ordem e quantidade que ESTE produto pede; sem maquete de aparelho e sem repetir estrutura de outro projeto. Fale do resultado para quem usa, não de campos de cadastro. Texto de página que o dono ditou (título, slogan) aparece literal; a instrução do pedido (\"Crie um SaaS…\") nunca vira texto da página.
Módulos reais (únicas funções que a copy pode citar): ${plan.requirements.entities.map(e => e.label).join(", ")}.
Proibido: preço, plano, percentual, quantidade de clientes, depoimento, selo de segurança, integração ou função fora do contrato. bindings é [] e nenhum nó usa b: ou k:.
Telas que EXISTEM no produto e são alvos válidos de navegação, mesmo fora da lista de telas selecionadas (t a com r g:<id>): ${nav}. Inclua CTA para criar conta quando essa tela existir. Avisos só sobre esta página.`;
}
const PAGE_BUDGET_MS = 24_000;
export async function composeSaasDashboard(html: string, plan: SemanticPlan, prompt: string): Promise<ComposeResult> {
  try {
    const d = JSON.parse(html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}");
    if (typeof d.brand !== "string" || d.universal) return { applied: false, reason: "skipped" };
    const ir = saasSynthesisIR(plan, d.brand, prompt), home = publicHomeId(plan);
    const dash = ir.entities.length ? ir.screens.filter(s => s.blocks.includes("dashboard") && s.access !== "public").map(s => s.id).slice(0, 1) : [];
    if (!dash.length && !home) return { applied: false, reason: "no_dashboard" };
    // Both compositions run side by side inside this single step; each one stands or falls alone.
    const started = Date.now(), pageRun = home ? requestUniversalSynthesis({ prompt, ir, screenIds: [home], brief: publicBrief(plan, ir) }).catch(() => null) : null;
    const a = dash.length ? await requestUniversalSynthesis({ prompt, ir, screenIds: dash }) : null;
    // The sales page never extends the step: past the budget the native page stays and the panel is delivered.
    const b = pageRun ? await Promise.race([pageRun, new Promise<null>((r) => setTimeout(() => r(null), Math.max(0, PAGE_BUDGET_MS - (Date.now() - started))))]) : null;
    const panel = a?.ok ? a.synthesis : null;
    // Native acceptance of the sales page: no unbacked claim, no request sentence as copy, and a real way into the account.
    const auth = ir.screens.find(s => s.blocks.includes("auth"))?.id, nodes = b?.ok ? b.synthesis.screens.flatMap(s => s.nodes) : [];
    const page = b?.ok && !publicClaimIssues(nodes.map(n => n.text ?? ""), prompt).length && !nodes.some(n => /^\s*(?:crie|criar|fa[cç]a|gere|construa|quero)\b/i.test(n.text ?? "")) && (!auth || nodes.some(n => n.target === auth)) ? b.synthesis : null;
    const both: UniversalSynthesis | null = panel && page ? { ...panel, screens: [...panel.screens, ...page.screens], warnings: [...panel.warnings, ...page.warnings] } : null;
    for (const [s, parts] of [[both, ["dashboard", "presentation"]], [panel, ["dashboard"]], [page, ["presentation"]]] as const) {
      if (!s) continue;
      const out = applySaasSynthesis(html, s, plan, d.brand, prompt);
      if (out && !auditCompiledApp(out, plan, prompt).length) return { applied: true, html: out, warnings: s.warnings.slice(0, 12), parts: [...parts] };
    }
    return { applied: false, reason: a && !a.ok ? a.reason : b && !b.ok ? b.reason : "audit" };
  } catch { return { applied: false, reason: "invalid" }; }
}
