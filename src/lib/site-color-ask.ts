/**
 * CORES DO SITE ESCOLHIDAS PELA PESSOA.
 *
 * Se o pedido já traz cor (nome ou hex), o chat NÃO pergunta: o pedido manda.
 * Se não traz, o chat pergunta ao vivo e a resposta entra no prompt como fato,
 * para o motor usar exatamente a cor escolhida.
 */

const COLOR_WORDS =
  /#[0-9a-f]{3,8}\b|\b(paleta|cores?|colorid[oa]|preto|branco|dourad[oa]|prata|prateado|azul|verde|vermelh[oa]|amarel[oa]|laranja|roxo|violeta|lil[áa]s|rosa|marrom|bege|areia|cinza|grafite|turquesa|ciano|magenta|bord[ôo]|vinho|salm[ãa]o|coral|creme|nude|terracota)\b/i;

export function hasColorHint(prompt: string): boolean {
  return COLOR_WORDS.test(prompt);
}

export type ColorChoice = { id: string; label: string; primary: string; support: string };

/** Opções apresentadas no chat — todas coerentes com um sistema profissional. */
export const COLOR_CHOICES: ColorChoice[] = [
  { id: "preto_dourado", label: "Preto e dourado", primary: "#C8A24A", support: "#0E0E10" },
  { id: "azul_branco", label: "Azul e branco", primary: "#1D4ED8", support: "#F8FAFC" },
  { id: "verde_areia", label: "Verde e areia", primary: "#15803D", support: "#EDE3D1" },
  { id: "grafite_roxo", label: "Grafite e roxo", primary: "#7C3AED", support: "#17171C" },
  { id: "vinho_creme", label: "Vinho e creme", primary: "#9F1239", support: "#F5EFE6" },
];

/** Anexa a escolha ao pedido original sem alterar uma palavra do que a pessoa escreveu. */
export function appendColorChoice(prompt: string, choice: ColorChoice): string {
  return `${prompt}\n\nCores escolhidas para o site: ${choice.label} — cor principal ${choice.primary}, cor de apoio ${choice.support}.`;
}

/** Cor descrita com as palavras da própria pessoa. */
export function appendColorText(prompt: string, text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean ? `${prompt}\n\nCores escolhidas para o site: ${clean}.` : prompt;
}
