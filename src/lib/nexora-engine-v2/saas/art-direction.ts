/**
 * Direção de arte do SaaS (puro): manifesto executivo, leitura do nicho e ícones vetoriais.
 * A IA recebe estas regras para não desenhar nada genérico; o runtime usa os mesmos ícones.
 */

/** Ícones de traço 24×24 (caminhos SVG). Nomes são o único vocabulário aceito da IA. */
export const SAAS_ICONS: Record<string, string> = {
  play: "M8 5.5v13l11-6.5z",
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  users: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8",
  user: "M20 21v-1a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  calendar: "M3 6h18v15H3zM3 10h18M8 3v4M16 3v4",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2",
  file: "M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6",
  clipboard: "M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4",
  pulse: "M3 12h4l2-6 4 12 2-6h6",
  stethoscope: "M6 3v6a4 4 0 0 0 8 0V3M10 13v3a5 5 0 0 0 10 0v-2M20 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
  money: "M3 7h18v10H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 10v4M18 10v4",
  card: "M2 6h20v12H2zM2 10h20M6 15h4",
  receipt: "M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6",
  briefcase: "M3 8h18v12H3zM8 8V5h8v3M3 13h18",
  building: "M4 21V4h10v17M14 9h6v12M8 8h2M8 12h2M8 16h2M2 21h20",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 12h.01",
  kanban: "M3 4h18v16H3zM9 4v16M15 4v16",
  box: "M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10",
  truck: "M2 6h12v10H2zM14 10h4l4 4v2h-8M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4M18 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
  book: "M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6M20 4v14h-6",
  cap: "M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5",
  scale: "M12 3v18M5 21h14M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z",
  key: "M15 9a4 4 0 1 0-1 2.6L21 19v2h-3v-2h-2v-2h-2l-1.4-1.4",
  tag: "M3 3h8l10 10-8 8L3 11zM7.5 7.5h.01",
  star: "M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  message: "M4 4h16v12H8l-4 4z",
  grid: "M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z",
};

/** Palavras do rótulo da tela → ícone (primeiro que casar vence). */
const KW: Array<[RegExp, string]> = [
  [/painel|dashboard|vis[aã]o|in[ií]cio|home/i, "chart"],
  [/paciente/i, "stethoscope"], [/prontu[aá]rio|laudo|exame/i, "clipboard"], [/consulta|agenda|agendamento|hor[aá]rio|reserva|evento/i, "calendar"],
  [/procedimento|tratamento|sa[uú]de/i, "pulse"],
  [/cliente|contato|lead|aluno|membro|usu[aá]rio|equipe|colaborador|funcion[aá]rio|pessoa|h[oó]spede/i, "users"],
  [/empresa|conta[s]? cliente|organiza|unidade|im[oó]ve|filial/i, "building"],
  [/oportunidade|neg[oó]cio|pipeline|funil|venda|deal/i, "target"],
  [/fatura|cobran|pagamento|recebimento|boleto/i, "receipt"], [/assinatura|plano/i, "card"],
  [/financ|receita|despesa|caixa|faturamento|or[cç]amento/i, "money"],
  [/etapa|fila|projeto|tarefa|demanda|ticket|chamado|kanban/i, "kanban"], [/contrato|documento|proposta|nota/i, "file"],
  [/produto|estoque|invent[aá]rio|item|pe[cç]a/i, "box"], [/entrega|frete|log[ií]stica|rota|pedido/i, "truck"],
  [/curso|aula|turma|disciplina/i, "cap"], [/processo|jur[ií]dic|advoga/i, "scale"],
  [/categoria|tag|etiqueta/i, "tag"], [/avalia|feedback|review/i, "star"], [/mensagem|suporte|atendimento/i, "message"],
  [/conta|perfil|login/i, "user"], [/config|ajuste|prefer/i, "settings"], [/seguran|acesso|permiss/i, "shield"],
  [/galeria|vitrine|acervo|portf[oó]lio|biblioteca|m[ií]dia/i, "grid"], [/est[uú]dio|cria[cç][aã]o|editor|produ[cç][aã]o/i, "target"],
];
export function iconForLabel(label: string): string {
  for (const [re, n] of KW) if (re.test(label)) return n;
  return "layers";
}
export function svgIcon(name: string): string {
  const d = SAAS_ICONS[name] ?? SAAS_ICONS.layers;
  return `<svg class="nx-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
}
/** Só nomes da biblioteca; rótulos sem ícone válido caem na leitura por palavra. */
export function sanitizeIcons(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 20)) {
    const n = String(v ?? "").toLowerCase().trim();
    if (SAAS_ICONS[n] && k.length <= 60) out[k.slice(0, 60)] = n;
  }
  return out;
}

/** Runtime do navegador: mesmos ícones e palavras do servidor (fonte única). */
export const ICON_RUNTIME = `var NXI=${JSON.stringify(SAAS_ICONS)},NXK=${JSON.stringify(KW.map(([r, n]) => [r.source, n]))};function icn(l){var o=(D.shell&&D.shell.icons)||{},n=o[l];if(!n||!NXI[n]){n="layers";for(var i=0;i<NXK.length;i++)if(new RegExp(NXK[i][0],"i").test(l)){n=NXK[i][1];break}}return'<svg class="nx-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+NXI[n]+'"/></svg>'}`;

export type SaasNiche = "health" | "sales" | "finance" | "education" | "legal" | "realestate" | "logistics" | "people" | "projects" | "general";
const NICHE_RE: Array<[SaasNiche, RegExp]> = [
  ["health", /cl[ií]nica|consult[oó]rio|paciente|prontu[aá]rio|m[eé]dic|odonto|sa[uú]de|hospital|terapia|psic[oó]log/i],
  ["legal", /advoca|jur[ií]dic|processo judicial|escrit[oó]rio de advo/i],
  ["realestate", /imobili[aá]ri|im[oó]ve|corretor|aluguel|condom[ií]nio/i],
  ["education", /escola|curso|aluno|turma|ensino|faculdade|professor/i],
  ["logistics", /log[ií]stica|frota|entrega|transportadora|estoque|armaz[eé]m/i],
  ["people", /\brh\b|recursos humanos|colaborador|folha de pagamento|recrutamento|vaga/i],
  ["finance", /financeiro|contabil|fatura|cobran[cç]a|fluxo de caixa|assinatura|mrr/i],
  ["sales", /crm|vendas|pipeline|funil|lead|oportunidade|b2b/i],
  ["projects", /projeto|tarefa|kanban|sprint|demanda|ag[eê]ncia/i],
];
export function detectSaasNiche(prompt: string): SaasNiche {
  for (const [n, re] of NICHE_RE) if (re.test(prompt)) return n;
  return "general";
}

const NICHE_RULES: Record<SaasNiche, string> = {
  health: "Nicho SAÚDE. Metáfora: prontuário digital calmo e preciso. Ficha do registro = paciente/consulta: iniciais em avatar circular, nome forte, linha secundária (especialidade/convênio/horário), pílula de status clínico. Tom calmo e confiável; vermelho só em alertas.",
  sales: "Nicho VENDAS/CRM. Metáfora: mesa de operações comerciais. Ficha = conta/oportunidade: avatar com iniciais da empresa, valor em destaque tabular, probabilidade/estágio como pílula, dono do negócio na linha secundária. Ritmo denso, contraste alto, destaque da marca nos números.",
  finance: "Nicho FINANÇAS. Metáfora: terminal financeiro sóbrio. Ficha = lançamento/fatura: valor grande tabular alinhado, vencimento e método na linha secundária, status de conciliação em pílula. Verde só para pago/positivo, âmbar para pendente.",
  education: "Nicho EDUCAÇÃO. Metáfora: secretaria acadêmica organizada. Ficha = aluno/turma/curso: avatar com iniciais, curso/turma na linha secundária, progresso ou situação em pílula. Tom acolhedor e legível.",
  legal: "Nicho JURÍDICO. Metáfora: dossiê de escritório premium. Ficha = processo/cliente: número/título forte, vara/área na linha secundária, fase em pílula. Tipografia séria, poucos acentos de cor.",
  realestate: "Nicho IMOBILIÁRIO. Metáfora: carteira de imóveis curada. Ficha = imóvel/cliente: título forte, bairro/valor na linha secundária, status (disponível/negociação) em pílula.",
  logistics: "Nicho LOGÍSTICA. Metáfora: torre de controle. Ficha = pedido/entrega/item: código forte, rota/quantidade na linha secundária, etapa em pílula. Visual técnico e de alto contraste.",
  people: "Nicho PESSOAS/RH. Metáfora: diretório de talentos. Ficha = colaborador/vaga: avatar com iniciais, cargo/área na linha secundária, situação em pílula.",
  projects: "Nicho PROJETOS. Metáfora: quadro de produção estilo Linear. Ficha = projeto/tarefa: título forte, responsável/prazo na linha secundária, etapa em pílula.",
  general: "Nicho GERAL. Deduza a metáfora do pedido do dono; ficha com avatar de iniciais, título forte, linha secundária útil e pílula de status.",
};

/** Manifesto enviado à IA antes de desenhar: regras que impedem resultado genérico. */
export function artDirection(prompt: string): string {
  const n = detectSaasNiche(prompt);
  return `MANIFESTO DE DIREÇÃO DE ARTE (obrigatório):
- ${NICHE_RULES[n]}
- Tema, paleta e superfícies nascem do pedido (claro, escuro, colorido, editorial…); cor citada pelo dono prevalece. Proibido cair no padrão escuro/azul genérico e cartões sem hierarquia.
- Cartão ativo/selecionado ganha brilho de borda sutil na cor da marca (box-shadow 0 0 0 1px + glow suave).
- Tipografia: títulos peso 800 e letter-spacing -0.02em; números com font-variant-numeric: tabular-nums; rótulos 11px caixa alta letter-spacing .08em com opacidade .6.
- Espaçamento em múltiplos de 8px, raio 12–16px, transições 120–200ms, :active scale(.98).
- Menu lateral: item com ícone + rótulo + contador, pílula de fundo no item ativo ([aria-current=true]), nunca texto solto.
- Nada de emoji, nada de lorem ipsum, nada de números ou nomes inventados: dados só pelos marcadores.`;
}
