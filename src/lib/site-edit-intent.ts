/**
 * NEXORA — LIVE EDIT INTENT (client-safe).
 *
 * Traduz o pedido do usuário em mensagens de progresso em tempo real
 * ("Modificando a cor onde você pediu…"). 100% determinístico, sem IA.
 */

const deburr = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const TARGET_LABELS: Array<[RegExp, string]> = [
  [/\btitulo|headline|h1\b/, "no título"],
  [/\bsubtitulo|subtitle|h2\b/, "no subtítulo"],
  [/\bbotao|botoes|button|cta\b/, "nos botões"],
  [/\bmenu|navbar|cabecalho|header|topo\b/, "no cabeçalho"],
  [/\brodape|footer\b/, "no rodapé"],
  [/\bpreco|precos|plano|planos|pricing\b/, "na seção de preços"],
  [/\bdepoimento|testemunh|review\b/, "nos depoimentos"],
  [/\bformulario|contato|form\b/, "no formulário"],
  [/\bcard|cards|servico|servicos\b/, "nos cards"],
  [/\bicone|icones\b/, "nos ícones"],
  [/\bimagem|imagens|foto|fotos|banner\b/, "nas imagens"],
  [/\bfundo|background|plano de fundo\b/, "no fundo"],
  [/\btexto|textos|paragrafo|paragrafos\b/, "no texto"],
];

function targetLabel(flat: string): string {
  for (const [re, label] of TARGET_LABELS) if (re.test(flat)) return label;
  return "onde você pediu";
}

export type EditIntentKind =
  | "color"
  | "text"
  | "size"
  | "layout"
  | "remove"
  | "style"
  | "generic";

export interface EditIntent {
  kind: EditIntentKind;
  /** Mensagem principal exibida enquanto a mudança é aplicada. */
  progress: string;
  /** Etapas curtas exibidas em sequência no chat. */
  steps: string[];
}

export function describeEditIntent(prompt: string): EditIntent {
  const flat = deburr(prompt);
  const where = targetLabel(flat);

  const isColor =
    /\b(cor|cores|colorir|pinta|pintar|fundo|background)\b/.test(flat) ||
    /#[0-9a-f]{3,8}\b/.test(flat) ||
    /\brgb\(|\b(azul|vermelh|verde|amarel|roxo|violeta|rosa|laranja|preto|branco|cinza|dourad|prat|bege|marrom|ciano|turquesa|lilas|salmao)/.test(
      flat,
    );
  const isRemove = /\b(remov|tira|tire|apag|delet|exclu|escond|oculta)/.test(flat);
  const isSize = /\b(maior|menor|aument|diminu|reduz|tamanho|fonte|letra)\b/.test(flat);
  const isText = /\b(troc|troq|mud|substitu|renome|escrev|corrig)/.test(flat) && /["'“”']/.test(prompt);
  const isLayout = /\b(centraliz|alinh|espac|respiro|compact|ordem|mover|move|posic|layout|grid|coluna)/.test(flat);
  const isStyle = /\b(negrito|italic|sombra|borda|arredond|maiuscul|minuscul|estilo)/.test(flat);

  if (isRemove)
    return {
      kind: "remove",
      progress: `Removendo o que você pediu ${where}…`,
      steps: ["Localizando o bloco no site", `Removendo ${where}`, "Validando a estrutura"],
    };
  if (isColor)
    return {
      kind: "color",
      progress: `Modificando a cor ${where}…`,
      steps: ["Entendendo o pedido", `Aplicando a nova cor ${where}`, "Gerando nova versão"],
    };
  if (isText)
    return {
      kind: "text",
      progress: `Alterando o texto ${where}…`,
      steps: ["Localizando o texto atual", `Trocando o texto ${where}`, "Gerando nova versão"],
    };
  if (isSize)
    return {
      kind: "size",
      progress: `Ajustando o tamanho ${where}…`,
      steps: ["Entendendo o pedido", `Ajustando tamanho ${where}`, "Gerando nova versão"],
    };
  if (isLayout)
    return {
      kind: "layout",
      progress: `Ajustando o layout ${where}…`,
      steps: ["Entendendo o pedido", `Reorganizando ${where}`, "Validando a estrutura"],
    };
  if (isStyle)
    return {
      kind: "style",
      progress: `Ajustando o estilo ${where}…`,
      steps: ["Entendendo o pedido", `Aplicando o estilo ${where}`, "Gerando nova versão"],
    };
  return {
    kind: "generic",
    progress: `Aplicando sua alteração ${where}…`,
    steps: ["Entendendo o pedido", `Aplicando a mudança ${where}`, "Gerando nova versão"],
  };
}
