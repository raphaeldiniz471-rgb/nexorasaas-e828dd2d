/** Reuses the existing complete-stream compositor; no raw model HTML or inference replay. */
import { actionText, appSynthesisIR, applyAppSynthesis, readAppDoc, type AppDoc } from "./app-bridge";
import { requestUniversalSynthesis } from "./synthesis.server";

export function appBrief(doc: AppDoc): string {
  return `CARTÕES NATIVOS DE ${doc.kind}. Esta chamada desenha espécimes de cartões, NÃO páginas novas. Não desenhe menu, contas, painel, preço ou pessoa fictícia. bindings é []. Não use k: ou p:.
Cada espécime tem uma árvore própria (a composição e o ritmo são livres para ESTE pedido). O h1 é seu título nativo; o compilador o transforma em h3 nos cartões repetidos. Cada campo é x exatamente {{campo}}, em nó separado; nunca escreva o valor real nem uma frase inventada. Use apenas os campos listados. Não esconda campos ou ações; no celular quebre a grade, preserve leitura e toque.
${doc.templates.map(t => `${t.id}: campos ${t.tokens.map(k => `{{${k}}}`).join(", ")}; obrigatórios ${t.required.join(", ")}; h1 = {{${t.title}}}; ações ${t.actions.map(a => `g:action_${a} com x ${actionText(a)}`).join("; ") || "nenhuma"}. ${t.actions[0] ? `A primeira ação é obrigatória.` : ""}`).join("\n")}
As ações a são transformadas pelo compilador em botões do executor existente. Não acrescente título fora do cartão nem estatística, recurso ou promessa. Cores só pelos tokens --nu-.`;
}
export async function composeApp(html: string, prompt: string): Promise<{ applied: true; html: string } | { applied: false; reason: string }> {
  const doc = readAppDoc(html); if (!doc) return { applied: false, reason: "unsupported" };
  const r = await requestUniversalSynthesis({ prompt, ir: appSynthesisIR(doc), screenIds: doc.templates.map(t => t.id), brief: appBrief(doc) });
  if (!r.ok) return { applied: false, reason: r.reason };
  const out = applyAppSynthesis(html, r.synthesis);
  return out ? { applied: true, html: out } : { applied: false, reason: "contract" };
}