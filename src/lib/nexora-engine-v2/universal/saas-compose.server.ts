/** Creator step: one composition call for the private dashboard of a compiled SaaS. Any failure keeps the native screen. */
import type { SemanticPlan } from "../saas/semantic-contract";
import { auditCompiledApp, visualTokens } from "../saas/visual-compiler";
import { applySaasSynthesis, isRequestCopy, operateScreenIds, publicClaimIssues, publicHomeId, saasSynthesisIR } from "./saas-bridge";
import { nativeNav, shellFromWire, shellIssues } from "./saas-shell";
import { expandOperateWire, operateWireSchema } from "./operate-wire";
import type { UniversalSynthesis } from "./synthesis";
import { requestUniversalSynthesis } from "./synthesis.server";

export type ComposeResult = { applied: true; html: string; warnings: string[]; parts: string[]; pageSkip: string | null; panelSkip: string | null; shellSkip?: string | null } | { applied: false; reason: string };
/** Sales page brief: real modules and real navigation only; the frame (brand, pages, sign-in, footer) is native. */
function publicBrief(plan: SemanticPlan, ir: ReturnType<typeof saasSynthesisIR>, copy?: Record<string, unknown>): string {
  const nav = ir.screens.filter(s => s.access === "public" || s.blocks.includes("auth")).map(s => `${s.id} = ${s.blocks.includes("auth") ? "criar conta / entrar" : s.label}`).join("; ");
  return `APRESENTAÇÃO PÚBLICA (página de vendas deste produto): cabeçalho com marca, páginas e Entrar e o rodapé já existem — não os repita. Componha do zero a abertura com a proposta de valor, o que o sistema resolve, como se usa e a chamada final, na forma, ordem e quantidade que ESTE produto pede; sem maquete de aparelho e sem repetir estrutura de outro projeto. Fale do resultado para quem usa, não de campos de cadastro. Texto de página que o dono ditou (título, slogan) aparece literal; a instrução do pedido (\"Crie um SaaS…\") nunca vira texto da página.
Módulos reais (únicas funções que a copy pode citar): ${plan.requirements.entities.map(e => e.label).join(", ")}.
Proibido: preço, plano, percentual, quantidade de clientes, depoimento, selo de segurança, integração ou função fora do contrato. bindings é [] e nenhum nó usa b: ou k:.
Telas que EXISTEM no produto e são alvos válidos de navegação, mesmo fora da lista de telas selecionadas (t a com r g:<id>): ${nav}. Inclua CTA para criar conta quando essa tela existir. Avisos só sobre esta página.${copy ? `\nTEXTO JÁ REDIGIDO E VALIDADO para este produto — é o texto desta página: use estes títulos e frases (pode escolher, encurtar e reordenar blocos; não troque o sentido, não acrescente promessa nem número): ${JSON.stringify({ selo: copy["eyebrow"], titulo: copy["headline"], resumo: copy["lead"], recursos: copy["pillars"], passos: copy["steps"], antesDepois: copy["compare"], perguntas: copy["faq"], fechamento: [copy["close"], copy["closeText"]] }).slice(0, 7000)}` : ""}`;
}
/** Earlier accepted screens and exactly the sources they use are kept; the new part never discards them. */
function mergeSaved(saved: UniversalSynthesis | undefined, s: UniversalSynthesis): UniversalSynthesis {
  const keep = saved?.screens.filter(sc => !s.screens.some(n => n.id === sc.id)) ?? [];
  const keptBindings = new Set(keep.flatMap(sc => sc.nodes.flatMap(n => n.binding ? [n.binding] : [])));
  if (saved?.shell && !s.shell) s = { ...s, shell: saved.shell };
  return keep.length && saved ? { ...s, screens: [...keep, ...s.screens], bindings: [...saved.bindings.filter(b => keptBindings.has(b.id) && !s.bindings.some(n => n.id === b.id)), ...s.bindings], warnings: [...saved.warnings, ...s.warnings] } : s;
}
const operateBrief = (wide: string[], menu: Array<[string, string]>, brand: string) => `TELAS DE TRABALHO — formato próprio desta chamada (substitui "screens com tree" e "bindings" na raiz): devolva UMA árvore em tree, o desenho que todas as telas de cadastro DESTE projeto compartilham, e em screens, para cada tela selecionada: title (título próprio e curto da tela), lead (uma frase de orientação para quem trabalha nela, ou "") e bindings (os indicadores daquela tela).
A árvore tem exatamente um h1 com x "{titulo}"; use "{resumo}" onde a frase entra; não escreva outro texto que só sirva a um cadastro.
Exatamente um nó r "k:records" (t div, x "", c []): é a área nativa com busca, filtro, lista ou quadro, formulário e ações. Não desenhe busca, tabela, botões nem formulário.
Nós r "b:<id curto>" são lugares de indicador. Cada tela preenche os lugares que fizerem sentido com um vínculo de MESMO id em seus bindings; lugar sem vínculo naquela tela desaparece junto com o cartão, então cada cartão de indicador contém só o nó do vínculo.
Cada tela precisa de pelo menos um vínculo; todos leem só o cadastro da própria tela (entitySlug). Tipos aceitos: metric, donut, bars, funnel, area, line. Sem search, period, export, activity ou navegação.
Escolha a silhueta pela natureza deste negócio (faixa de números, coluna de análise ao lado da lista, cabeçalho editorial…), diferente do painel e sem moldura em volta da área nativa. O nome do cadastro já aparece na barra do topo: title diz o trabalho feito ali (nunca só o nome do cadastro).
As telas terão quantidades diferentes de indicadores: use grades que se ajustam sozinhas (repeat(auto-fit,minmax(…,1fr))) para que lugares removidos não deixem buraco, e não reserve coluna fixa para um lugar que pode sumir.${wide.length ? `\nNestas telas a área nativa é um quadro de colunas por etapa e precisa da largura inteira (nada ao lado dela): ${wide.join(", ")}. Como o desenho é único, mantenha a área nativa em largura inteira.` : ""}
No celular tudo em uma coluna e a área nativa na largura inteira. Avisos só sobre estas telas.
${menu.length ? `CASCA DO SISTEMA — em shell devolva UMA árvore: a moldura que envolve todas as telas privadas DESTE projeto (marca, menu e a área da tela). Ela substitui o menu lateral padrão; desenhe a navegação que este negócio pede (coluna lateral, trilho estreito, faixa no topo, grupos com legenda…), com as cores do projeto (var(--nu-…)).
SEÇÕES NATIVAS da casca: main = tela completa. Exatamente um nó r "p:main" (t div, x "", c []): é a tela nativa inteira (barra do topo, conteúdo). Não desenhe título de tela, conta, busca nem botões; sem h1.
Estas rotas EXISTEM no HTML final, inclusive as não selecionadas no CONTRATO REAL acima. Não as descarte nem alegue que são inexistentes. O menu tem exatamente um nó t "a" por tela, com r "g:<id>" e x igual ao nome da tela, todos dentro de um mesmo contêiner que não contém o p:main: ${menu.map(([id, label]) => `${id} = ${label}`).join("; ")}.
A marca aparece como texto "${brand}". Outros textos só como legendas curtas de grupo, sem números. Sem b: e sem k:. O ícone de cada tela é colocado pelo sistema antes do nome.
No celular o sistema transforma o menu em faixa horizontal no topo; em m apenas reduza espaçamentos.` : 'Em shell devolva { "t": "div", "x": "", "s": "", "m": "", "r": "", "c": [] }.'}`;
/** Creator step: one call draws this project's working screens around their untouched native record areas. Failure keeps them native. */
export async function composeSaasOperate(html: string, plan: SemanticPlan, prompt: string, options?: { screenIds: string[]; diagnostic?: string; shell?: boolean; native?: string; images?: Record<string, string> }): Promise<ComposeResult> {
  try {
    const d = JSON.parse(html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}");
    if (typeof d.brand !== "string") return { applied: false, reason: "skipped" };
    const ir = saasSynthesisIR(plan, d.brand, prompt), ids = options?.screenIds ?? operateScreenIds(html, plan);
    if (!ids.length) return { applied: false, reason: "no_screens" };
    const tokens = visualTokens(prompt); ir.visual = { ...ir.visual, theme: tokens.mode, accent: tokens.primary };
    // Fact from the compiled screens, not a preference: boards scroll sideways when squeezed.
    const wide = plan.semantic.screens.filter(n => ids.includes(n.id.replace(/-/g, "_")) && html.slice(html.indexOf(`<section id="s-${n.id}"`)).split('<section id="s-')[1]?.includes("data-nx-kb=")).map(n => n.id.replace(/-/g, "_"));
    // The menu the compiled app really has: the frame must link exactly these screens, by their own names.
    const ws = html.indexOf('class="nx-screen nx-ws'), native = ws < 0 ? null : nativeNav(html.slice(html.lastIndexOf("<section", ws)));
    const labels = new Map((native?.hrefs ?? []).map(h => [h.slice(3).replace(/-/g, "_"), plan.semantic.screens.find(t => `#s-${t.id}` === h)?.label ?? native?.labels.get(h) ?? ""] as [string, string]).filter(([, l]) => l && !/[&<]/.test(l)));
    if (labels.size !== (native?.hrefs.length ?? 0)) labels.clear();
    if (options?.shell === false) labels.clear();
    let frame: ReturnType<typeof shellFromWire> = null;
    const r = await requestUniversalSynthesis({ prompt, ir, screenIds: ids, brief: operateBrief(wide, [...labels], d.brand) + (options?.diagnostic ? `\nCORREÇÃO: reescreva apenas a árvore solicitada para resolver estes defeitos observados. Preserve o objetivo, a copy e a paleta do pedido. Nunca tente corrigir scripts ou regras: ${options.diagnostic}` : ""), images: options?.images, wire: { schema: operateWireSchema, expand: raw => { frame = labels.size ? shellFromWire((raw as { shell?: unknown } | null)?.shell, labels) : null; return expandOperateWire(raw); } } });
    if (!r.ok) return { applied: false, reason: r.reason };
    const base = mergeSaved(d.universal?.composition as UniversalSynthesis | undefined, r.synthesis), shell = frame as ReturnType<typeof shellFromWire>;
    // The frame is accepted or dropped on its own: a refused menu never costs the composed screens.
    const frameIssues = shell ? shellIssues(shell, labels, d.brand) : [];
    const source = options?.native ?? html;
    const framed = shell && !frameIssues.length ? applySaasSynthesis(source, { ...base, shell }, plan, d.brand, prompt) : null;
    const withShell = !!framed && framed.includes('class="nu-shell"') && !auditCompiledApp(framed, plan, prompt).length;
    const out = withShell ? framed : applySaasSynthesis(source, base, plan, d.brand, prompt);
    if (!out || auditCompiledApp(out, plan, prompt).length) return { applied: false, reason: "audit" };
    return { applied: true, html: out, warnings: r.synthesis.warnings.slice(0, 12), parts: withShell ? ["operate", "shell"] : ["operate"], pageSkip: null, panelSkip: null, shellSkip: withShell ? null : !shell ? "missing" : frameIssues.includes("Menu incompleto.") ? "menu_incomplete" : frameIssues.length ? "invalid" : "audit" };
  } catch { return { applied: false, reason: "invalid" }; }
}
/** One failed module only. The validated visual tree is regenerated; no arbitrary model code is executed. */
export async function repairSaasDesign(html: string, plan: SemanticPlan, prompt: string, screen: string, diagnostic: string, repairShell: boolean, native: string): Promise<ComposeResult> {
  try {
    const d = JSON.parse(html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}");
    const ir = saasSynthesisIR(plan, String(d.brand), prompt), target = ir.screens.find(s => s.id === screen);
    if (!target || target.access === "owner") return { applied: false, reason: "unsupported_repair" };
    if (target.blocks.includes("records")) return composeSaasOperate(html, plan, prompt, { screenIds: [screen], diagnostic, shell: repairShell, native });
    if (repairShell) return { applied: false, reason: "unsupported_shell" };
    const page = screen === publicHomeId(plan);
    const result = await requestUniversalSynthesis({ prompt, ir, screenIds: [screen], brief: (page ? publicBrief(plan, ir, d.commercialCopy) : "") + `\nCORREÇÃO LOCAL: redesenhe somente esta tela para resolver os defeitos observados ${diagnostic}. Preserve o sentido da copy, as cores e as fontes reais. Não altere regras, scripts nem dados.` });
    if (!result.ok) return { applied: false, reason: result.reason };
    const nodes = result.synthesis.screens.flatMap(s => s.nodes), auth = ir.screens.find(s => s.blocks.includes("auth"))?.id;
    if (page && (publicClaimIssues(nodes.map(n => n.text ?? ""), prompt).length || nodes.some(n => isRequestCopy(n.text ?? "")) || (auth && !nodes.some(n => n.target === auth)))) return { applied: false, reason: "claims" };
    const out = applySaasSynthesis(native, mergeSaved(d.universal?.composition, result.synthesis), plan, d.brand, prompt);
    return out && !auditCompiledApp(out, plan, prompt).length ? { applied: true, html: out, warnings: result.synthesis.warnings, parts: [screen], pageSkip: null, panelSkip: null } : { applied: false, reason: "audit" };
  } catch { return { applied: false, reason: "invalid" }; }
}
export async function composeSaasDashboard(html: string, plan: SemanticPlan, prompt: string, part: "dashboard" | "presentation" | "both" = "both", images?: Record<string, string>): Promise<ComposeResult> {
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
    const a = dash.length ? await requestUniversalSynthesis({ prompt, ir, screenIds: dash, images }) : null;
    const b = pageHome ? await requestUniversalSynthesis({ prompt, ir, screenIds: [pageHome], images, brief: publicBrief(plan, ir, d.commercialCopy && typeof d.commercialCopy === "object" ? d.commercialCopy as Record<string, unknown> : undefined) }) : null;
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
