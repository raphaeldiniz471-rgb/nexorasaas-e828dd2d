/** Reuses the existing complete-stream compositor; no raw model HTML or inference replay. */
import { actionText, appSynthesisIR, applyAppSynthesis, cardTemplates, CHROME_ID, chromeParts, readAppDoc, type AppDoc } from "./app-bridge";
import { requestUniversalSynthesis } from "./synthesis.server";

const PART_TEXT: Record<string, string> = { top: "barra superior", nav: "barra de navegação", navitem: "cada botão da navegação", sheet: "gaveta ou janela que sobe (sacola, formulário, confirmação)", primary: "botão principal", chip: "filtros, categorias e dias", slot: "botões de horário", field: "campos de digitação", player: "barra fixa do player" };
export function appBrief(doc: AppDoc): string {
  return `CARTÕES NATIVOS DE ${doc.kind}. Esta chamada desenha espécimes de cartões, NÃO páginas novas. Não desenhe menu, contas, painel, preço ou pessoa fictícia. bindings é []. Não use k: ou p:.
Cada espécime tem uma árvore própria (a composição e o ritmo são livres para ESTE pedido). O h1 é seu título nativo; o compilador o transforma em h3 nos cartões repetidos. Cada campo é x exatamente {{campo}}, em nó separado; nunca escreva o valor real nem uma frase inventada. Use apenas os campos listados. Não esconda campos ou ações; no celular quebre a grade, preserve leitura e toque.
${cardTemplates(doc).map(t => `${t.id}: campos ${t.tokens.map(k => `{{${k}}}`).join(", ")}; obrigatórios ${t.required.join(", ")}; h1 = {{${t.title}}}; ações ${t.actions.map(a => `g:action_${a} com x ${actionText(a)}`).join("; ") || "nenhuma"}. ${t.actions[0] ? `A primeira ação é obrigatória.` : ""}`).join("\n")}
As ações a são transformadas pelo compilador em botões do executor existente. Não acrescente título fora do cartão nem estatística, recurso ou promessa. Cores só pelos tokens --nu-.${["store", "delivery", "personal", "media"].includes(doc.kind) ? `
O cartão é inserido DENTRO de uma moldura nativa que já tem fundo, borda, foto e botão de favorito, e pode ter só 140px de largura no celular. Por isso: raiz sem fundo, sem borda, sem sombra e com padding de no máximo 12px; uma única coluna (nunca dois elementos lado a lado); nenhum bloco interno com fundo ou borda além dos botões; botões com largura 100%; botão principal com fundo --nu-primary e texto --nu-on-primary; texto nunca em --nu-bg. A variação entre projetos vem da ordem, hierarquia, tamanhos, pesos, espaçamentos e forma dos botões.` : ""}
${CHROME_ID}: NÃO é um cartão; é a aparência das peças fixas do aplicativo (o compilador aplica só os estilos de cada nó na peça nativa, que continua no lugar e funcionando). Raiz + h1 com x {{brand}} + um nó p por peça, com x exatamente {{peça}}: ${chromeParts(doc.kind).map(k => `{{${k}}} = ${PART_TEXT[k] ?? k}`).join("; ")}. Em cada peça use só padding, gap, font-size, font-weight, letter-spacing, text-transform, border (e lados), border-radius, background, color, box-shadow e backdrop-filter. Sempre que definir background defina também color no mesmo nó, em par legível (--nu-surface com --nu-fg, --nu-bg com --nu-fg, --nu-primary com --nu-on-primary). padding e gap até 28px, font-size entre 11px e 20px, em px. As peças devem combinar com os cartões desenhados acima e com o clima deste pedido.`;
}
export async function composeApp(html: string, prompt: string): Promise<{ applied: true; html: string } | { applied: false; reason: string }> {
  const doc = readAppDoc(html); if (!doc) return { applied: false, reason: "unsupported" };
  const r = await requestUniversalSynthesis({ prompt, ir: appSynthesisIR(doc), screenIds: doc.templates.map(t => t.id), brief: appBrief(doc) });
  if (!r.ok) return { applied: false, reason: r.reason };
  const out = applyAppSynthesis(html, r.synthesis);
  return out ? { applied: true, html: out } : { applied: false, reason: "contract" };
}