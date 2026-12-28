import { isDigitalApp, digitalKind, digitalCard, digitalChrome, digitalCss, fontLink, DIGITAL_JS } from "./digital-identity";
/**
 * Soberania do prompt (puro): quando o usuário declara as abas/telas do app ("Aba Farmácia",
 * "1. Planos", "abas: A, B e C"), o app nasce exatamente com essas abas e o conteúdo escrito
 * sob cada uma — sem dias da semana, checklist, cesta ou rastreio que não foram pedidos.
 */
import { pickAccentHex } from "./app-blueprint";
import { findGif, isGymPrompt } from "./gym-gifs";
import { QR_JS, PIX_JS, pixKeyFromPrompt } from "./pix";
import { checkoutRuntime as _ck } from "./checkout-runtime";
const checkoutRuntime = (w: string, k: string, b: string) => _ck(w, k, b, QR_JS, PIX_JS);
/** Ícone vetorial da aba na barra inferior, deduzido do título. */
export function navIcon(t: string, i: number): string {
  const P: [RegExp, string][] = [
    [/in[ií]cio|home|principal/i, '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'],
    [/treino|exerc|modalidad|muscul/i, '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>'],
    [/plano|pre[cç]o|mensal|assin/i, '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>'],
    [/equipe|corpo|profiss|barbeir|m[eé]dic|time/i, '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M15 15c3 0 6 1.5 6 4"/>'],
    [/unidade|local|endere|contato|hor[aá]rio|onde|atendimento/i, '<path d="M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>'],
    [/perfil|conta/i, '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'],
    [/nota|anota|ideia|rascunho|di[aá]rio/i, '<path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5M8 13h8M8 17h5"/>'],
    [/categ|tag|pasta|cole[cç]/i, '<path d="M3 7h7l2 2h9v10H3z"/>'],
    [/livro|biblioteca|leitura|estante/i, '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>'],
    [/tarefa|checklist|pend/i, '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>'],
    [/socorro|emerg|sos|urg|guincho|resgate/i, '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>'],
    [/hist[oó]rico|pedidos|meus|anterior|recibo/i, '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v3h6V3M9 11h6M9 15h4"/>'],
    [/agend|agenda|reserv|marcar|calend/i, '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>'],
    [/corte|barba|estilo|beleza|cabelo|sal[aã]o/i, '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>'],
    [/oficina|mec[aâ]n|pneu|borrach|ferrament|manuten|reparo|conserto/i, '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'],
    [/servi[cç]o|cat[aá]logo|produto|loja|vitrine/i, '<path d="M4 7h16l-1.5 12a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z"/><path d="M9 7a3 3 0 0 1 6 0"/>'],
    [/galeria|foto|portf[oó]lio|look/i, '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>'],
    [/avalia|depoim|favorit/i, '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.8 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>'],
    [/suporte|ajuda|d[uú]vida|chat|mensage/i, '<path d="M4 5h16v11H8l-4 4z"/>'],
    [/pagamento|carteira|financ|saldo/i, '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>'],
    [/dieta|card[aá]pio|menu|nutri/i, '<path d="M4 3v8a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 2-3 5-3 8h3v10"/>'],
  ];
  const d = P.find(([r]) => r.test(t))?.[1] ?? (i === 0 ? P[0][1] : '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>');
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}
export type DeclaredTab = { title: string; lines: string[] };
/** Linha que declara uma aba/tela — nunca pode ser apagada como "instrução". */
export const isTabHeadLine = (line: string) => /^\s*(?:#{1,6}\s*)?(?:\d{1,2}\s*[.)\-–]\s*)?(?:\*\*)?\s*(?:aba|tela|se[cç][aã]o)\b/i.test(line);

const HEAD = /^\s*(?:#{1,6}\s*)?(?:\d{1,2}\s*[.)\-–]\s*)?(?:\*\*)?\s*(?:aba|tela|se[cç][aã]o)\s*(?:\d{1,2}\s*)?[:\-–.]?\s*(?:d[eoa]s?\s+)?([^\n]+)$/i;
const STYLE = /\b(cor(?:es)?|estilo|design|visual|paleta|fonte|tipografia|layout|moderno|minimalista|mobile-?first)\b|#[0-9a-f]{3,8}\b/i;
/** Dentro de uma aba só a linha que DECLARA estilo é descartada; "Design limpo" num serviço é conteúdo. */
const STYLE_LINE = /^(?:cor(?:es)?|estilo|design|visual|paleta|fonte|tipografia|layout|identidade)\b[^:]{0,20}:|^#[0-9a-f]{3,8}\b/i;
const ROUTINE = /\b(rotinas?|h[aá]bitos?|treinos?|checklist|hidrata[cç][aã]o)\b/i;

const clean = (s: string) => s.replace(/\*\*/g, "").replace(/^[\s\-–•*>]+/, "").replace(/[.;:]+$/, "").replace(/^["“'](.*)["”']$/, "$1").trim();
const titleOf = (raw: string) => {
  const t = clean(raw).split(/\s*(?::|\s[-–]\s|\(|,|\bonde\b|\bcom\b|\bque\b)\s*/i)[0].trim();
  const w = t.split(/\s+/).slice(0, 3).join(" ");
  return w ? w.charAt(0).toUpperCase() + w.slice(1) : "";
};

const STOP = /^(uma|um|outra|outro|nova|novo|cada|essa|esta|aba|abas|tela|telas|de|do|da|dos|das|com|e|ai|aí|onde|aonde|que|para|pela|pelo|na|no|em|ela|ele|isso|tbm|tamb[eé]m|chamada|chamado)$/i;
/** Abas citadas em texto corrido: "remédios disponíveis em uma aba e outra apresentação... uma outra aba planos... e outra perfil". */
function proseTabs(p: string): string[] {
  if (!/\babas?\b/i.test(p)) return [];
  const found: Array<[number, string]> = [];
  const add = (i: number, w: string | undefined) => { if (w && !STOP.test(w) && w.length >= 3) found.push([i, w]); };
  for (const m of p.matchAll(/\b(?:uma|outra|nova)\s+(?:outra\s+)?aba\s+(?:de\s+|do\s+|da\s+|chamada\s+)?([a-zà-ú]+)/gi)) add(m.index ?? 0, m[1]);
  for (const m of p.matchAll(/\b([a-zà-ú]+)\s+(?:[a-zà-ú]+\s+)?em\s+uma\s+aba\b/gi)) add(m.index ?? 0, m[1]);
  for (const m of p.matchAll(/\be\s+(?:uma\s+)?outra\s+(?!aba\b)([a-zà-ú]+)/gi)) add(m.index ?? 0, m[1]);
  const seen = new Set<string>(); const out: string[] = [];
  for (const [, w] of found.sort((a, b) => a[0] - b[0])) {
    const t = w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    if (!seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); out.push(t); }
  }
  return out;
}

/** Bloco 2: o trecho do texto entre a menção de uma aba e a próxima vira o conteúdo dela. */
function fillProse(p: string, titles: string[]): DeclaredTab[] {
  const low = p.toLowerCase();
  const pos = titles.map((t) => low.search(new RegExp(`\\b${t.toLowerCase()}`)));
  return titles.map((title, i) => {
    const start = pos[i]; if (start < 0) return { title, lines: [] };
    const next = pos.filter((x) => x > start).sort((a, b) => a - b)[0] ?? p.length;
    const seg = p.slice(start + title.length, next).replace(/\b(?:em\s+uma|uma\s+outra|e\s+outra|outra)\s+aba\b|\be\s+outra\s*$|\bfa[cç]a\s+esse\s+prompt\b/gi, " ");
    const lines = seg.split(/\s*(?:[.;\n]|\be\s+tbm\b|\bai\b|\baí\b)\s*/i).map(clean)
      .filter((l) => l.length >= 8 && !STYLE.test(l) && !/\b(voc[eê]|cri[ae]|crie|fala|apresenta|aonde|onde|eu\s+(?:entro|vejo)|quero|deve|precisa)\b/i.test(l)).map((l) => l.charAt(0).toUpperCase() + l.slice(1)).slice(0, 6);
    return { title, lines };
  });
}

/** Remove citação markdown (">"), negrito/itálico soltos e marcadores antes de ler. */
export const unquote = (s: string) => s.replace(/^\s*(?:>\s*)+/, "").replace(/^\s*[-*•]\s+(?=\*{0,2}\s*(?:aba|tela|se[cç][aã]o)\b)/i, "");
/** Linha de comando ao criador, nunca conteúdo de aba. */
export const INSTRUCTION = /^(?:crie|criar|fa[cç]a|monte|gere|desenvolva|quero|preciso|identidade(?:\s+visual)?|estrutura\s+do\s+aplicativo|barra\s+inferior|regras?\b|observa[cç][aã]o|importante)\b/i;

export function extractDeclaredTabs(prompt: string): DeclaredTab[] {
  const p = String(prompt ?? "").split(/\r?\n/).map(unquote).join("\n");
  const tabs: DeclaredTab[] = []; let cur: DeclaredTab | null = null;
  for (const line of p.split(/\r?\n/)) {
    const m = line.match(HEAD);
    if (INSTRUCTION.test(clean(line))) { if (/^\s*(?:\*\*)?\s*(?:regras?|observa|importante)/i.test(clean(line))) cur = null; continue; }
    if (m && !/^s\b/i.test(m[1])) {
      const title = titleOf(m[1]);
      if (title && title.length <= 45 && !tabs.some((t) => t.title.toLowerCase() === title.toLowerCase())) {
        cur = { title, lines: [] }; tabs.push(cur);
        const rest = clean(m[1].slice(m[1].search(/[:\-–]/) + 1));
        if (/[:\-–]/.test(m[1]) && rest && rest.length > 3) cur.lines.push(rest);
        continue;
      }
    }
    const t = clean(line);
    if (cur && t && !STYLE_LINE.test(t) && t.length >= 3) cur.lines.push(t);
  }
  if (tabs.length < 2) {
    // "Abas:" sozinho na linha → cada linha seguinte "Nome:" ou palavra curta vira aba; "- item" entra na aba atual.
    const ls = p.split(/\r?\n/), ai = ls.findIndex((l) => /^\s*(?:\*\*)?\s*abas?\s*(?:\*\*)?\s*:?\s*(?:\*\*)?\s*$/i.test(l));
    if (ai >= 0) {
      const out: DeclaredTab[] = []; let at: DeclaredTab | null = null;
      const fk = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      for (const raw of ls.slice(ai + 1)) {
        const t = raw.replace(/\*\*/g, "").trim(); if (!t) continue;
        const bullet = /^[-–•*]\s+/.test(t), body = clean(t.replace(/^[-–•*]\s+/, ""));
        // "- Agendar" logo após "Abas:" é o nome da aba (mesmo sem itens) — telas funcionais nunca somem.
        if (bullet && !at && body.length <= 28 && !PRICE.test(body)) { if (!out.some((o) => fk(o.title) === fk(body))) out.push({ title: titleOf(body), lines: [] }); continue; }
        const hk = !bullet && t.match(/^([A-Za-zÀ-ú][A-Za-zÀ-ú &]{1,27}?)\s*:?\s*$/);
        const same = hk ? out.find((o) => fk(o.title) === fk(titleOf(hk[1]))) : undefined;
        if (same) { at = same; continue; }
        const h = !bullet && t.match(/^([A-Za-zÀ-ú][A-Za-zÀ-ú &]{1,27}?)\s*:?\s*$/);
        if (h && !PRICE.test(t) && !/whats|telefone|endere/i.test(t)) { at = { title: titleOf(h[1]), lines: [] }; out.push(at); continue; }
        if (bullet && at && body.length >= 3) { at.lines.push(body); continue; }
        if (!bullet) break; // texto solto encerra a lista de abas
      }
      if (out.length >= 2) return out.slice(0, 6);
    }
    const inl = p.match(/\babas?[ \t]*(?:\([^)]*\))?[ \t]*:[ \t]*([^.\n]{3,200})/i);
    if (inl) {
      const names = inl[1].split(/\s*(?:,|;|\be\b|\/)\s*/).map(titleOf).filter((n) => n && n.length <= 28);
      if (names.length >= 2) {
        // Liga blocos "Modalidades:" / "Treinadores:" às abas listadas, sem exigir a palavra "Aba".
        const out = names.slice(0, 5).map((title) => ({ title, lines: [] as string[] }));
        const key = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
        let at: { title: string; lines: string[] } | null = null;
        for (const raw of p.split(/\r?\n/)) {
          const t = raw.replace(/\*\*/g, "").replace(/^[\s\-–•*>#]+/, "").trim(); if (!t || /^abas?\b/i.test(t)) continue;
          const h = t.match(/^([^:]{2,40}):\s*(.*)$/);
          const hit = h ? out.find((o) => key(o.title) === key(h[1])) : undefined;
          if (hit) { at = hit; if (h![2] && h![2].length > 3) hit.lines.push(h![2]); continue; }
          if (h && !/R\$/.test(t) && h[2] === "") { at = null; continue; }
          if (INSTRUCTION.test(clean(t))) continue;
          if (at && t.length >= 3 && !STYLE_LINE.test(t)) at.lines.push(clean(t));
        }
        return out;
      }
    }
    const prose = proseTabs(p);
    if (prose.length >= 2) return fillProse(p, prose.slice(0, 5));
    return [];
  }
  return tabs.slice(0, 6);
}

/** O prompt declarou ≥2 abas e não pediu um app de rotina → as abas do prompt mandam. */
export function hasSovereignTabs(prompt: string): boolean {
  // Abas declaradas são soberanas: nenhuma palavra do catálogo (ex.: "hidratação capilar") as anula.
  void ROUTINE;
  return extractDeclaredTabs(prompt).length >= 2;
}

const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const PRICE = /R\$\s?\d[\d.]*(?:,\d{2})?/;

export function pickPromptColor(prompt: string): string {
  return pickAccentHex(prompt) ?? "#2563EB"; // cor viva do prompt (hex ou em português); branco/preto viram fundo, nunca destaque
}

/** Nome do cabeçalho: "Aplicativo Mobile-First: Hospital & Centro Médico São Lucas". */
export function pickHeaderBrand(prompt: string): string | null {
  const p = String(prompt ?? "");
  const q = p.match(/\b(?:aplicativo|app)\b[^\n"“]{0,60}?["“]([^"”\n]{3,80})["”]/i);
  if (q) return q[1].split(/\s+[-–|]\s+/)[0].trim();
  const m = p.match(/^\s*(?:aplicativo|app)\b(?:(?!abas|servi[cç]|produt|itens|menu|telas|card[aá]pio)[^:\n]){0,40}:\s*([^\n]{3,60})$/im)
    ?? p.match(/\b(?:[Aa]plicativo|[Aa]pp|APP)\b[^\n.:]{0,30}?\b(?:para|pro|pra)\s+(?:(?:o|a|os|as)\s+)?(?:(?:estabelecimento|empresa|neg[oó]cio|loja)\s+)?([A-ZÀ-Ú][^\n.,;:]{2,60})/)
    ?? p.match(/\b(?:[Aa]plicativo|[Aa]pp|APP)\b[^\n.:]{0,40}?\b(?:d[aoe]s?|estabelecimento|loja)\s+([A-ZÀ-Ú][^\n.,;:]{2,60})/);
  return m ? m[1].replace(/\s+(?:com|que|onde|tema|no|na|em)\b.*$/i, "").replace(/[.;]+$/, "").trim() || null : null;
}

/** Motor Camaleão: ação genérica deduzida do que o item é — nunca de um molde de nicho. */
export type ChameleonAct = "reserve" | "order" | "plan";
export const ACT_LABEL: Record<ChameleonAct, string> = { reserve: "Reservar", order: "Adicionar", plan: "Assinar" };
const SVC_NICHE = /barbear|sal[aã]o|est[eé]tic|cl[ií]nic|consult|tatu|manicure|sobrancelh|massag|spa\b|borrach|oficina|mec[aâ]nic|guincho|lava-?jato|pet ?shop|banho e tosa|dentist|fisio|psic|advoc/i;
const REPAIR = /borrach|oficina|mec[aâ]nic|guincho|conserto|reparo|socorro|balanceament|lava-?jato|(?:troca|alinhament\w*|manuten\w*|instala\w*)\s+(?:de\s+|d[oa]s?\s+)?(?:pneu|roda|freio|[oó]leo do motor|motor|carro|ve[ií]culo|moto|bateria|ar[- ]condicionado|el[eé]tric|hidr[aá]ulic)/i;
/** Rótulo do botão deduzido do contexto (prompt + aba + item) — universal, nunca "Adicionar" em serviço. */
export function actLabel(a: ChameleonAct, tab: string, line: string, prompt = ""): string {
  if (a === "plan") return "Assinar";
  if (a === "order") return /card[aá]pio|lanche|bebida|comida|pizza|delivery|restaurante|caf[eé]/i.test(`${prompt} ${tab}`) ? "Pedir" : "Adicionar";
  if (/\/\s*(?:noite|di[aá]ria|hora|h)\b|sala|quarto|su[ií]te|espa[cç]o|mesa|quadra/i.test(`${tab} ${line}`)) return "Reservar";
  if (REPAIR.test(`${tab} ${line}`) || REPAIR.test(prompt)) return "Solicitar";
  return "Agendar";
}
export function actOf(tab: string, line: string, prompt = ""): ChameleonAct {
  const s = `${tab} ${line}`.toLowerCase();
  if (/\/\s*m[eê]s|mensal|\bplanos?\b|assinatura/.test(s)) return "plan";
  // Produto físico (peso/volume/unidade ou aba de produtos) é sempre compra, mesmo em app de serviço.
  if (/produto|loja|acess[oó]rio/i.test(tab) || /\b\d+(?:[.,]\d+)?\s?(?:kg|g|ml|l|un|unid)\b/i.test(line)) return "order";
  if (prompt && SVC_NICHE.test(prompt) && !/card[aá]pio|bebida|produto|loja|lanche|caf[eé]|comida|bar\b/i.test(tab)) return "reserve";
  if (/\/\s*m[eê]s|mensal|\bplanos?\b|assinatura/.test(s)) return "plan";
  if (/\/\s*(?:hora|h|dia|di[aá]ria|noite|sess[aã]o)\b|reserv|agend|sala|consulta|sess[aã]o/.test(s)) return "reserve";
  return "order";
}
export const WA = (p: string) => { const m = p.match(/(?:whats\w*|zap\w*|wpp|telefone|celular|fone|contato|n[uú]mero)[^\d+]{0,20}(\+?55)?\s*\(?(\d{2})\)?\s*(9?\d{4})[-\s]?(\d{4})/i) ?? p.match(/(?<![\d,.])(\+?55)?\s*\(?([1-9]\d)\)?\s*(9\d{4})[-\s]?(\d{4})(?![\d,])/); return m ? `55${m[2]}${m[3]}${m[4]}` : ""; };
/** Horário e dias de funcionamento lidos do prompt ("terça a sábado, das 09h às 20h"); sem dado → padrão comercial. */
const DOW = ["dom", "seg", "ter", "qua", "qui", "sex", "s[aá]b"];
export function openingHours(p: string): { from: number; to: number; days: number[] } {
  const t = String(p ?? "").toLowerCase();
  const h = t.match(/(?:das?|de)\s*(\d{1,2})(?::\d{2})?\s*h?\s*(?:às|as|a|até|-|–)\s*(\d{1,2})(?::\d{2})?\s*h/);
  let from = 9, to = 18;
  if (h) { const a = +h[1], b = +h[2]; if (a < 24 && b <= 24 && b !== a) { from = a; to = b > a ? b : b + 24; } }
  const ix = (w: string) => DOW.findIndex((d) => new RegExp("^" + d).test(w));
  const r = t.match(/\b(dom\w*|seg\w*|ter[cç]\w*|qua\w*|qui\w*|sex\w*|s[aá]b\w*)\s*(?:a|à|até|-|–)\s*(dom\w*|seg\w*|ter[cç]\w*|qua\w*|qui\w*|sex\w*|s[aá]b\w*)/);
  let days = [1, 2, 3, 4, 5, 6];
  if (r) { const a = ix(r[1]), b = ix(r[2]); if (a >= 0 && b >= 0) { days = []; for (let d = a; ; d = (d + 1) % 7) { days.push(d); if (d === b || days.length > 7) break; } } }
  else if (/todos os dias|diariamente|24\s*h/.test(t)) days = [0, 1, 2, 3, 4, 5, 6];
  return { from, to, days };
}

const SVG = (d: string) => `<i class="ii" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg></i>`;
/** Ícone contextual do cartão informativo, deduzido do próprio texto (sem inventar conteúdo). */
function infoIcon(l: string): string {
  if (/hor[aá]rio|\d{1,2}h|seg|ter[cç]a|s[aá]bado|domingo|aberto/i.test(l)) return SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');
  if (/rua|av\.|avenida|endere|bairro|local|mapa|cep/i.test(l)) return SVG('<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>');
  if (/whats|telefone|fone|\(\d{2}\)|contato/i.test(l)) return SVG('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>');
  if (/estaciona|wi-?fi|caf[eé]|bebida|cerveja|lounge|ambiente|conforto/i.test(l)) return SVG('<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.8 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>');
  return SVG('<path d="M5 12l4 4L19 6"/>');
}
/** Histórico real do aparelho: agendamentos (nx-agenda) e pedidos (nx-orders) feitos nas outras abas. */
export function historyPanel(): string {
  return `<div class="hx" data-hx="1"></div><script>(function(){var B=document.currentScript.previousElementSibling,j=function(k){try{return JSON.parse(localStorage.getItem(k)||'[]')}catch(_){return[]}},e=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};function d(){var A=j('nx-agenda').map(function(x,i){return{t:Date.parse((x.d||'')+'T'+(x.h||'00:00'))||i,b:x.s||'Agendamento',m:(x.d||'').split('-').reverse().join('/')+(x.h?' às '+x.h:''),st:'Agendado'}}),O=j('nx-orders').map(function(o){return{t:o.t,b:(o.itens||[]).map(function(i){return (i.q>1?i.q+'× ':'')+i.i}).join(', ')||'Pedido',m:new Date(o.t).toLocaleDateString('pt-BR')+' · '+(o.id||''),st:o.status||'Enviado'}}),L=A.concat(O).sort(function(a,b){return b.t-a.t});B.innerHTML=L.length?L.map(function(x){return '<article class="c hxi"><i class="ic">✓</i><div class="tx"><b>'+e(x.b)+'</b><p>'+e(x.m)+'</p></div><span class="pi hxs">'+e(x.st)+'</span></article>'}).join(''):'<div class="c f"><p class="in">Nada por aqui ainda. Seus agendamentos e pedidos aparecem aqui.</p></div>'}d();addEventListener('storage',d);addEventListener('nx-state-ready',d);document.addEventListener('submit',function(){setTimeout(d,50)},true);document.addEventListener('click',function(){setTimeout(d,300)},true)})()</script>`;
}
/** Perfil nativo: avatar com iniciais, dados salvos, resumo do histórico e sair. */
export function profilePanel(): string {
  return `<div class="c pfc" data-pf="1"><i class="av" id="nx-pfa">?</i><div class="tx"><b id="nx-pfn">Visitante</b><p id="nx-pfe">Entre para salvar seus dados</p></div></div><div class="pfk"><div class="c"><b id="nx-pfc1">0</b><p>Agendamentos</p></div><div class="c"><b id="nx-pfc2">0</b><p>Pedidos</p></div></div><form class="c f" onsubmit="event.preventDefault();localStorage.setItem('nx-perfil',JSON.stringify(Object.fromEntries(new FormData(this))));this.querySelector('small').textContent='Dados salvos neste aparelho.';window.nxPf&&nxPf()"><input name="nome" placeholder="Nome" required><input name="email" type="email" placeholder="E-mail"><input name="tel" placeholder="Telefone"><button>Salvar meus dados</button><small></small></form><button type="button" class="go pfo" onclick="localStorage.removeItem('nx-perfil');window.nxLogout?nxLogout():0;nxPf()">Sair</button><script>window.nxPf=function(){var j=function(k,d){try{return JSON.parse(localStorage.getItem(k)||d)}catch(_){return JSON.parse(d)}},p=j('nx-perfil','{}'),u=j('nx-user','{}'),n=p.nome||u.n||'',m=p.email||u.e||'',f=document.querySelector('[data-pf] ~ form');document.getElementById('nx-pfn').textContent=n||'Visitante';document.getElementById('nx-pfe').textContent=[m,p.tel].filter(Boolean).join(' · ')||'Entre para salvar seus dados';document.getElementById('nx-pfa').textContent=n?n.split(/\\s+/).slice(0,2).map(function(w){return w[0]}).join('').toUpperCase():'?';document.getElementById('nx-pfc1').textContent=j('nx-agenda','[]').length;document.getElementById('nx-pfc2').textContent=j('nx-orders','[]').length;if(f){f.nome.value=n;f.email.value=m;f.tel.value=p.tel||''}};nxPf();addEventListener('nx-state-ready',nxPf);document.addEventListener('click',function(){setTimeout(nxPf,300)},true)</script>`;
}
/** Aba sem conteúdo no prompt: ferramenta real deduzida do título (agenda, socorro ou contato) — nunca "em breve". */
export function opsPanel(title: string, tabs: DeclaredTab[], prompt: string, brand: string): string {
  const w = WA(prompt), svcs = tabs.flatMap((x) => x.lines.filter((l) => PRICE.test(l)).map((l) => clean(l.replace(PRICE, "").split(/\s*[:\-–]\s+/)[0])));
  const send = (msg: string) => w ? `window.open('https://wa.me/${w}?text='+encodeURIComponent(${msg}),'_blank','noopener,noreferrer')` : "0";
  if (/agend|agenda|hor[aá]rio|reserv|marcar/i.test(title)) {
    const oh = openingHours(prompt), hs: string[] = [];
    for (let x = oh.from; x < oh.to && hs.length < 16; x++) hs.push(`${String(x % 24).padStart(2, "0")}:00`);
    const slots = hs.map((h) => `<label class="sl"><input type="radio" name="h" value="${h}" required><span>${h}</span></label>`).join("");
    return `<form class="c f bk" onsubmit="event.preventDefault();var f=Object.fromEntries(new FormData(this)),k='nx-agenda',a=JSON.parse(localStorage.getItem(k)||'[]');a.push(f);localStorage.setItem(k,JSON.stringify(a));try{var M=document.querySelector('meta[name=nx-app]'),at=Date.parse(f.d+'T'+f.h),tl=String(f.t||'').replace(/\\D/g,'');if(M&&M.getAttribute('data-api')&&at&&tl.length>=10)fetch(M.getAttribute('data-api')+'/api/public/app-bookings',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({p:M.content,sv:f.s||'Agendamento',pr:'',at:at,min:60,n:f.n,t:tl})}).catch(function(){})}catch(_){}this.querySelector('small').textContent='Agendado: '+(f.s||'')+' em '+f.d+' às '+f.h+'.';${send(`'Olá ${esc(brand)}, quero agendar '+(f.s||'')+' em '+f.d+' às '+f.h+' — '+f.n`)}">${svcs.length ? `<select name="s" required><option value="">Escolha o serviço</option>${svcs.map((x) => `<option>${esc(x)}</option>`).join("")}</select>` : ""}<input name="d" type="date" required data-days="${oh.days.join(",")}" onchange="var g=new Date(this.value+'T12:00').getDay(),ok=(this.dataset.days||'').split(',').indexOf(String(g))>=0;this.setCustomValidity(ok?'':'Fechado neste dia. Escolha outra data.');this.reportValidity()"><div class="sls">${slots}</div><input name="n" placeholder="Seu nome" required><input name="t" type="tel" inputmode="tel" placeholder="WhatsApp com DDD" required><button>Confirmar agendamento</button><small></small></form>`;
  }
  if (/socorro|emerg|sos|urg|guincho|resgate/i.test(title)) {
    return `<div class="c f sos"><p class="in">Precisa de ajuda agora? Envie sua localização em um toque.</p><button class="go" onclick="var b=this,go=function(l){${send(`'Socorro! Preciso de atendimento. '+l`)};b.textContent='Pedido enviado'};navigator.geolocation?navigator.geolocation.getCurrentPosition(function(p){go('https://maps.google.com/?q='+p.coords.latitude+','+p.coords.longitude)},function(){go('')}):go('')">Pedir socorro agora</button>${w ? `<a class="go" href="tel:+${w}">Ligar</a>` : ""}</div>`;
  }
  if (/hist[oó]rico|pedidos|meus|anterior|recibo/i.test(title)) return historyPanel();
  return `<form class="c f" onsubmit="event.preventDefault();var m=this.m.value;localStorage.setItem('nx-msg-'+Date.now(),m);this.querySelector('small').textContent='Mensagem registrada.';${send(`m`)}"><textarea name="m" placeholder="Escreva sua mensagem sobre ${esc(title)}" required></textarea><button>Enviar</button><small></small></form>`;
}
/** Cartão herói imersivo da aba Início: foto real (se houver) + scrim + pílulas só com dados do prompt. */
function heroCard(brand: string, hero: string | null | undefined, t: DeclaredTab, tabs: DeclaredTab[], prompt = ""): string {
  const prices = tabs.flatMap((x) => x.lines.map((l) => l.match(PRICE)?.[0]).filter(Boolean) as string[]);
  const nums = prices.map((p) => Number(p.replace(/[^\d,]/g, "").replace(",", "."))).filter((n) => n > 0);
  const pills: string[] = [];
  if (nums.length) pills.push(`Serviços a partir de R$ ${Math.min(...nums).toFixed(2).replace(".", ",")}`);
  const hours = tabs.flatMap((x) => x.lines).find((l) => /\d{1,2}h|\d{1,2}:\d{2}/.test(l) && l.length < 50);
  if (hours) pills.push(hours.replace(/^[-–•*\s]+/, ""));
  const svc = tabs.findIndex((x) => x.lines.some((l) => PRICE.test(l)));
  const go = svc >= 0 ? `<button class="ga" data-goto="${svc}" aria-label="Ver serviços">→</button>` : "";
  // Chamada da capa: frase curta do próprio prompt (aba Início) — nunca repete o nome da marca.
  const head = heroHeadline(brand, t, tabs);
  return `<div class="hc${hero ? "" : " nf"}">${hero ? `<img src="${esc(hero)}" alt="">` : ""}${greeting(prompt)}<div class="pl">${pills.slice(0, 2).map((p) => `<span class="pi">${esc(p)}</span>`).join("")}</div><h1>${esc(head)}</h1>${go}</div>`;
}
/** Frase de destaque da capa vinda do prompt; sem frase curta usa o título da aba de serviços. */
export function heroHeadline(brand: string, t: DeclaredTab, tabs: DeclaredTab[]): string {
  const b = brand.toLowerCase();
  const line = t.lines.map((l) => l.replace(/^[-–•*\s]+/, "").replace(/^[^:]{2,30}:\s*/, "").trim())
    .find((l) => !PRICE.test(l) && l.length >= 8 && l.length <= 60 && !l.toLowerCase().includes(b));
  if (line) return line.replace(/[.;]$/, "");
  const svc = tabs.find((x) => x.lines.some((l) => PRICE.test(l)));
  const desc = tabs.flatMap((x) => x.lines).map((l) => l.replace(/^[-–•*\s]+/, "").replace(PRICE, "").split(/\s*[:\-–]\s+/)[0].trim()).find((l) => l.length >= 6 && l.length <= 50 && !l.toLowerCase().includes(b));
  const ttl = [svc?.title, ...tabs.map((x) => x.title)].find((x) => x && !/^(in[ií]cio|home|principal)$/i.test(x.trim()));
  return desc ?? ttl ?? brand; // nunca "Início" como título da capa
}
/** Saudação sutil por horário do aparelho (ou frase do dono: Saudação: "..."). */
export function greeting(prompt: string): string {
  const own = prompt.match(/sauda[cç][aã]o[^:\n]{0,20}:\s*["“]?([^"”\n]{3,80})/i)?.[1]?.trim();
  return `<div class="gr"><span class="dt" id="nx-dt"></span><b id="nx-gr">${own ? esc(own) : "Olá"}</b><small>Que bom ter você aqui.</small></div>${own ? "" : `<script>(function(){var d=document.getElementById('nx-dt');d&&(d.textContent='HOJE, '+new Date().toLocaleDateString('pt-BR',{day:'numeric',month:'long'}).toUpperCase());var h=new Date().getHours(),g=document.getElementById('nx-gr');g&&(g.textContent=h>=5&&h<12?'Bom dia':h<18&&h>=12?'Boa tarde':'Boa noite')})()</script>`}`;
}
/** Endereço real do prompt (linha com rua/avenida), usado no botão Rota e em "Como chegar". */
export const pickAddress = (p: string): string => { const m = p.match(/(?:endere[cç]o\s*[:\-–]\s*)?((?:rua|r\.|av\.|avenida|alameda|travessa|rodovia|pra[cç]a|estrada)\s[^\n]{3,120})/i); return m ? m[1].replace(/[*_`]/g, "").replace(/[.;]\s*$/, "").trim() : ""; };
const LOGO = {
  wa: '<svg viewBox="0 0 24 24"><path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z"/><path fill="#fff" d="M17.4 14.6c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1l-.9 1.1c-.2.2-.3.2-.6.1a8 8 0 0 1-4-3.5c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3 1.8.8 2.5.8 3.4.7.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3z"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path fill="#EA4335" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7z"/><circle cx="12" cy="9" r="2.6" fill="#fff"/><path fill="#4285F4" d="M12 2a7 7 0 0 1 7 7c0 1.4-.5 3-1.2 4.5L12 9z" opacity=".9"/><path fill="#FBBC04" d="M5 9c0 1.4.5 3 1.2 4.5L12 9z" opacity=".9"/></svg>',
  tel: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#34C759"/><path fill="#fff" d="M8.2 5.5h2l1 3-1.4 1a7.5 7.5 0 0 0 4.7 4.7l1-1.4 3 1v2a1.7 1.7 0 0 1-1.8 1.7A11.5 11.5 0 0 1 6.5 7.3 1.7 1.7 0 0 1 8.2 5.5z"/></svg>',
};
const QI = (svg: string) => `<i class="qi" aria-hidden="true">${svg}</i>`;
/** Ações rápidas: círculos com logo oficial e ação real; só aparecem quando o prompt traz o dado. */
export type ArchitectGate = { routine: boolean; whatsapp: boolean; route: boolean; call: boolean; digital: boolean };
function quickActions(brand: string, prompt: string, tabs: DeclaredTab[], gate?: ArchitectGate | null): string {
  const w = gate && !gate.whatsapp && !gate.call ? null : WA(prompt), svc = tabs.findIndex((x) => x.lines.some((l) => PRICE.test(l))), addr = gate && !gate.route ? null : pickAddress(prompt);
  const q: string[] = [];
  if (w) q.push(`<a class="qa" href="https://wa.me/${w}" target="_blank" rel="noopener noreferrer">${QI(LOGO.wa)}<span>WhatsApp</span></a>`);
  if (addr) q.push(`<a class="qa" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr || brand)}" target="_blank" rel="noopener noreferrer">${QI(LOGO.map)}<span>Rota</span></a>`);
  if (w) q.push(`<a class="qa" href="tel:+${w}">${QI(LOGO.tel)}<span>Ligar</span></a>`);
  if (svc > 0) q.push(`<button type="button" class="qa" data-goto="${svc}">${SVG('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>')}<span>${esc(tabs[svc].title.split(/[\s&]+/)[0])}</span></button>`);
  return `<div class="qr">${q.join("")}</div>`;
}
/** Visão geral: constância semanal real (visitas registradas no aparelho), anel SVG na cor da marca. */
/** Rotina só quando o dono pede acompanhamento explícito (presença, frequência, hábitos, check-in). */
export const wantsRoutine = (p: string): boolean => /marcar\s+presen[cç]a|frequ[eê]ncia|check-?in|h[aá]bitos?|rotina|minha\s+semana|dias\s+de\s+treino|const[aâ]ncia|acompanhamento\s+semanal/i.test(p);
export function overview(): string {
  return `<div class="ov"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--bd)" stroke-width="3.4"/><circle id="nx-rg" cx="18" cy="18" r="15.9" fill="none" stroke="var(--p)" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="0 100"/></svg><div class="tx"><b>Sua semana</b><p id="nx-ovt">0 de 5 dias</p><button type="button" class="go" id="nx-ck">Marcar presença hoje</button></div></div><script>(function(){var K='nx-wk',w=function(){var d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-d.getDay());return d.toISOString().slice(0,10)},t=new Date().toISOString().slice(0,10),s;try{s=JSON.parse(localStorage.getItem(K)||'{}')}catch(e){s={}}if(s.w!==w())s={w:w(),d:[]};var r=function(){var n=s.d.length,p=Math.min(100,n*20);document.getElementById('nx-rg').setAttribute('stroke-dasharray',p+' 100');document.getElementById('nx-ovt').textContent=n+' de 5 dias';var b=document.getElementById('nx-ck');if(s.d.indexOf(t)>=0){b.textContent='Presença marcada ✓';b.disabled=true}};document.getElementById('nx-ck').onclick=function(){if(s.d.indexOf(t)<0)s.d.push(t);localStorage.setItem(K,JSON.stringify(s));r()};window.addEventListener('nx-state-ready',function(){try{s=JSON.parse(localStorage.getItem(K)||'{}');if(s.w!==w())s={w:w(),d:[]};r()}catch(_){}});r()})()</script>`;
}
/** Cartão de ação: primeiro item com preço do prompt (nada inventado) + botão que leva à aba dele. */
export function actionCard(tabs: DeclaredTab[], skip = ""): string {
  const i = tabs.findIndex((x) => x.lines.some((l) => PRICE.test(l)));
  if (i < 0) return "";
  const nm = (x: string) => x.replace(/^[-–•*\s]+/, "").replace(PRICE, "").split(/\s*[:\-–|]\s*/)[0].trim().toLowerCase();
  const pr = tabs[i].lines.filter((x) => PRICE.test(x));
  const l = (pr.find((x) => nm(x) !== skip.trim().toLowerCase()) ?? pr[0]).replace(/^[-–•*\s]+/, "");
  const name = l.replace(PRICE, "").split(/\s*[:\-–|]\s*/)[0].trim(), price = l.match(PRICE)![0];
  if (!name) return "";
  return `<div class="ov" style="display:block"><small style="opacity:.7;letter-spacing:.08em">HOJE — ${esc(tabs[i].title.toUpperCase())}</small><b style="display:block;font-size:1.15em;margin:6px 0">${esc(name)}</b><p>${esc(price)}</p><button type="button" class="go" data-goto="${i}">Ver detalhes →</button></div>`;
}
/** Entrada: conta real do app (e-mail/senha ou Google) quando servido pela Nexora; fora dela, só o nome no aparelho. */
export function entryGate(_brand: string): string {
  return `<div id="nx-gate" style="position:fixed;inset:0;z-index:99;display:none;align-items:center;justify-content:center;padding:24px;background:var(--bg);overflow:auto"><form style="width:100%;max-width:360px;display:grid;gap:12px"><b class="gt" style="font-size:1.5em">Entrar</b><p style="opacity:.75">Entre ou crie sua conta para continuar.</p><input name="n" placeholder="Seu nome" minlength="2" maxlength="80" autocomplete="name" style="padding:14px;border-radius:14px;border:1px solid var(--bd);background:transparent;color:inherit"><input name="e" type="email" placeholder="E-mail" maxlength="255" autocomplete="email" style="padding:14px;border-radius:14px;border:1px solid var(--bd);background:transparent;color:inherit"><input name="pw" type="password" placeholder="Senha (mín. 6)" minlength="6" maxlength="128" autocomplete="current-password" style="padding:14px;border-radius:14px;border:1px solid var(--bd);background:transparent;color:inherit"><small class="ge" style="color:#dc2626;min-height:1em"></small><button class="go gb">Entrar</button><a class="gg" target="_top" style="display:none;align-items:center;justify-content:center;gap:10px;padding:13px;border-radius:14px;border:1px solid var(--bd);color:inherit;text-decoration:none;font-weight:600"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Entrar com Google</a><button type="button" class="gm" style="background:none;border:0;color:var(--p);font-weight:600;padding:8px">Não tem conta? Criar conta</button><button type="button" class="gv" style="background:none;border:0;color:inherit;opacity:.7;text-decoration:underline;padding:6px">Explorar sem conta</button></form></div><script>(function(){var G=document.getElementById('nx-gate'),F=G.querySelector('form'),E=G.querySelector('.ge'),K='nx-user',M=document.querySelector('meta[name="nx-app"]'),P=M&&M.content,A=M&&M.getAttribute('data-api'),up=false,u;try{u=JSON.parse(localStorage.getItem(K)||'null')}catch(e){}
var a=function(){var g=document.getElementById('nx-gr');g&&u&&u.n&&(g.textContent=g.textContent.replace(/[,!].*$/,'')+', '+u.n.split(' ')[0]+'!')};
var save=function(x){u=x;localStorage.setItem(K,JSON.stringify(u));G.style.display='none';a()};
var show=function(m){G.style.display='flex';E.textContent=m||''};
var mode=function(v){up=v;F.n.style.display=v?'':'none';F.n.required=v;G.querySelector('.gt').textContent=v?'Criar conta':'Entrar';G.querySelector('.gb').textContent=v?'Criar conta':'Entrar';F.pw.autocomplete=v?'new-password':'current-password';G.querySelector('.gm').textContent=v?'Já tem conta? Entrar':'Não tem conta? Criar conta';E.textContent=''};
var api=function(b){return fetch(A+'/api/public/app-auth',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok){var x=new Error(j.error||'Não foi possível concluir');x.st=r.status;throw x}return j})})};
if(!P){G.querySelector('.gv').onclick=function(){G.style.display='none'};F.pw.remove();G.querySelector('.gm').remove();F.n.required=true;G.querySelector('.gt').textContent='Bem-vindo';G.querySelector('.gb').textContent='Continuar';if(u&&u.n){a();return}show();F.onsubmit=function(ev){ev.preventDefault();save({n:F.n.value.trim(),e:F.e.value.trim()})};return}
F.e.required=true;F.pw.required=true;mode(!u);G.querySelector('.gv').onclick=function(){sessionStorage.setItem('nx-guest','1');G.style.display='none'};window.nxLogin=function(){mode(!u);show()};var gg=G.querySelector('.gg');gg.href=A+'/api/public/app-auth?p='+encodeURIComponent(P)+'&r='+encodeURIComponent(location.href.split('#')[0]);gg.style.display='flex';
G.querySelector('.gm').onclick=function(){mode(!up)};
F.onsubmit=function(ev){ev.preventDefault();var b=G.querySelector('.gb');b.disabled=true;E.textContent='';api(up?{a:'signup',p:P,n:F.n.value.trim(),e:F.e.value.trim(),pw:F.pw.value}:{a:'login',p:P,e:F.e.value.trim(),pw:F.pw.value}).then(function(j){save({n:j.n,e:j.e,s:j.s})}).catch(function(x){E.textContent=x.message}).then(function(){b.disabled=false})};
window.nxLogout=function(){localStorage.removeItem(K);u=null;show()};
var h=location.hash.match(/nx_s=([^&]+)/),er=location.hash.match(/nx_err=([^&]+)/);if(h||er)history.replaceState(null,'',location.pathname+location.search);
var s=h?h[1]:u&&u.s;if(er)show(decodeURIComponent(er[1]));else if(!s){if(!sessionStorage.getItem('nx-guest'))show()}else{if(u&&u.n)a();else G.style.display='none';api({a:'me',s:s}).then(function(j){save({n:j.n,e:j.e,s:s})}).catch(function(x){if(x.st===401){localStorage.removeItem(K);u=null;show('Sua sessão expirou. Entre novamente.')}else if(!u||!u.s)show(x.message)})}})()</script>`;
}
/** Destaques em bento com foto: 1 card amplo + 2 compactos, só com itens de preço do prompt que têm foto. */
export type HomeTopo = "bento" | "carousel" | "editorial";
/** Topologia da Home: pedido explícito no prompt vence; senão escolha estável por marca+prompt (mesmo app, mesmo layout). */
export function pickHomeTopo(brand: string, prompt: string): HomeTopo {
  if (/carrossel|carousel|deslizar/i.test(prompt)) return "carousel";
  if (/editorial|lista elegante|revista/i.test(prompt)) return "editorial";
  if (/bento|mosaico/i.test(prompt)) return "bento";
  let h = 0; for (const ch of brand + "|" + prompt) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (["bento", "carousel", "editorial"] as const)[h % 3];
}
export function bentoCard(tabs: DeclaredTab[], photo: (n: string) => string | null, topo: HomeTopo = "bento", skip = ""): string {
  const i = tabs.findIndex((x) => x.lines.some((l) => PRICE.test(l)));
  if (i < 0) return "";
  const its = tabs[i].lines.filter((l) => PRICE.test(l)).map((l) => { const x = l.replace(/^[-–•*\s]+/, ""); const name = x.replace(PRICE, "").split(/\s*[:\-–|]\s*/)[0].trim(); return { name, price: x.match(PRICE)![0], img: photo(name) }; }).filter((x) => x.name && x.img && x.name.toLowerCase() !== skip.trim().toLowerCase()).slice(0, topo === "bento" ? 3 : 6);
  if (!its.length) return "";
  if (topo !== "bento") return `<div class="ml">Nossos destaques</div><div class="${topo === "carousel" ? "hk" : "he"}">${its.map((x) => `<button type="button" class="hi" data-goto="${i}"><img src="${esc(x.img!)}" alt="${esc(x.name)}" loading="lazy"><span><b>${esc(x.name)}</b><em>${esc(x.price)}</em></span></button>`).join("")}</div>`;
  return `<div class="ml">Nossos destaques</div><div class="bt">${its.map((x, k) => `<button type="button" class="bc${k ? "" : " bw"}" data-goto="${i}"><img src="${esc(x.img!)}" alt="${esc(x.name)}" loading="lazy"><span><b>${esc(x.name)}</b><em>${esc(x.price)}</em></span></button>`).join("")}</div>`;
}
export function isStyleLine(l: string): boolean {
  const x = l.replace(/^[-–•*\s]+/, "");
  return /#[0-9a-f]{3,8}\b/i.test(x) || /^(visual|tema|estilo|cores?|paleta|design|identidade visual|layout)\b/i.test(x);
}
/** Home por intenção + semente: urgência abre com SOS, visual abre com destaques, resto rotaciona — sem soma fixa. */
function homeHead(brand: string, hero: string | null | undefined, t: DeclaredTab, tabs: DeclaredTab[], prompt: string, gate: ArchitectGate | null | undefined, bento: string, routine: boolean, hasItems: boolean): string {
  const sosTab = tabs.findIndex((x) => /socorro|emerg|sos|urg|guincho|resgate/i.test(x.title));
  const urgent = sosTab > 0 || /\b(socorro|emerg[eê]ncia|24\s?h|guincho)\b/i.test(prompt);
  const visual = /portf[oó]lio|galeria|estilo|corte|look|est[eé]tica|beleza|tatua/i.test(prompt);
  const qa = quickActions(brand, prompt, tabs, gate);
  const feat = bento || actionCard(tabs, tabs[0] ? heroHeadline(brand, tabs[0], tabs) : "");
  const sos = urgent ? `<div class="ov sosx" style="display:block"><b>Precisa de ajuda agora?</b><p>Atendimento rápido com sua localização.</p>${sosTab > 0 ? `<button type="button" class="go" data-goto="${sosTab}">Pedir socorro</button>` : opsPanel("socorro", tabs, prompt, brand)}</div>` : "";
  const units = [qa, feat, routine ? overview() : ""].filter(Boolean);
  let h = 0; for (const ch of brand + "|" + prompt) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  let order = units.length > 1 ? [...units.slice(h % units.length), ...units.slice(0, h % units.length)] : units;
  if (visual && feat) order = [feat, ...order.filter((u) => u !== feat)];
  if (urgent) order = [qa, ...order.filter((u) => u !== qa)];
  return heroCard(brand, hero, t, tabs, prompt) + sos + order.join("") + (hasItems ? `<div class="ml">${bento ? "Informações" : "Em destaque"}</div>` : "");
}
export function renderTabbedApp(brand: string, prompt: string, tabs: DeclaredTab[], hero?: string | null, itemImages: Record<string, string> = {}, gate?: ArchitectGate | null): string {
  const color = pickPromptColor(prompt);
  // Instruções de aparência (cor/tema/visual) nunca viram conteúdo de aba — universal.
  tabs = tabs.map((t) => ({ ...t, lines: t.lines.filter((l) => !isStyleLine(l)) }));
  // Tema: escuro só quando o prompt pede fundo escuro; claro é o padrão.
  const noDark = /(n[aã]o|nunca|sem)\s+(usar\s+)?fundo[^.\n]{0,15}\b(preto|escuro)/i;
  const dark = !noDark.test(prompt) && /fundo[^.\n]{0,40}\b(preto|escuro|grafite|carv[aã]o|noturno)|\bdark\b|tema escuro|(visual|modo|estilo|design)[^.\n]{0,20}\bescuro/i.test(prompt) && !/fundo[^.\n]{0,30}\b(claro|branco|off-?white)/i.test(prompt);
  let first = true;
  const gym = isGymPrompt(prompt);
  const routine = gate ? gate.routine : wantsRoutine(prompt); // Agente Arquiteto manda; regex só sem ele
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, "");
  const imgIx = new Map(Object.entries(itemImages).map(([k, v]) => [norm(k).trim(), v]));
  // Foto do item por nome (sem foto → cartão nativo com monograma; nada quebra).
  const photo = (n: string): string | null => { const q = norm(clean(n)).trim(); let v = imgIx.get(q); if (!v && q.length > 2) for (const [k, u] of imgIx) if (k.length > 2 && (q.startsWith(k) || k.startsWith(q) || q.includes(k))) { v = u; break; } return v && /^(https:\/\/|\/api\/public\/)/.test(v) ? v : null; };
  const topo = pickHomeTopo(brand, prompt);
  const bento = tabs[0] ? bentoCard(tabs, photo, topo, heroHeadline(brand, tabs[0], tabs)) : "";
  const digital = isDigitalApp(prompt) && !routine && !gym, dk = digitalKind(prompt);
  const screen = (t: DeclaredTab, i: number) => {
    if (digital) {
      const its = t.lines.map((l, k) => digitalCard(dk, t.title, l, k)).join("");
      return `<section class="s${i ? "" : " nx-cur"}${i ? "" : " k-home"}" id="t${i}">${i ? `<h2>${esc(t.title)}</h2>` : heroCard(brand, hero, t, tabs, prompt) + digitalChrome(tabs.slice(1).filter((x) => !/^(perfil|conta)/i.test(x.title)).map((x) => x.title))}<div class="dl">${i ? its : tabs.slice(1).flatMap((x) => x.lines.map((l, k) => digitalCard(dk, x.title, l, k))).slice(0, 6).join("") || its}</div>${!its && i ? `<p class="e">Conteúdo desta aba em breve.</p>` : ""}</section>`;
    }
    const team = /barbeir|equipe|corpo|profission|m[eé]dic|time|staff|instrutor|professor|treinador|coach|personal|tatuador|cabeleireir/i.test(t.title);
    const items = t.lines.map((l) => {
      const price = l.match(PRICE)?.[0];
      const [name, ...rest] = l.replace(PRICE, "").split(/\s*[:\-–]\s+/);
      const a = actOf(t.title, l, prompt), lb = actLabel(a, t.title, l, prompt), n = esc(clean(name)), d = esc(rest.join(" — ")), pr = esc(price ?? "");
      // data-k/n/d/p/a: marcadores estáveis para a IA redesenhar o cartão (applyTabsShell) sem perder dados/ação.
      const hl = price && first ? (first = false, " hl") : "";
      const gif = !price && gym ? findGif(clean(name)) : null;
      if (gif) { const id = "nx-ex-" + norm(clean(name)).replace(/\s+/g, "-").slice(0, 40); return `<article class="c ex w" data-k="info" data-d="${esc(l)}"><img class="exg" src="${gif}" alt="${n}" loading="lazy"><b>${n}</b>${rest.length ? `<p>${d}</p>` : ""}<form class="lg" data-id="${id}"><input name="s" inputmode="numeric" placeholder="Séries"><input name="r" placeholder="Reps"><input name="c" placeholder="Carga (kg)"><button class="go">Salvar carga</button></form></article>`; }
      return price
        ? `<article class="c${hl}" data-k="item" data-n="${n}" data-d="${d}" data-p="${pr}" data-a="${a}" data-l="${esc(lb)}">${photo(name) ? `<img class="ct" src="${esc(photo(name)!)}" alt="${n}" loading="lazy">` : `<i class="ic" aria-hidden="true">${esc(clean(name).charAt(0).toUpperCase())}</i>`}<div class="tx"><b>${n}</b>${rest.length ? `<p>${d}</p>` : ""}</div><div class="ac"><span class="pr">${pr}</span><button class="go" data-act="${a}" data-item="${n}" data-price="${pr}">${esc(lb)}</button></div></article>`
        : `<article class="c${l.length > 40 ? " w" : ""}" data-k="info" data-d="${esc(l)}">${team && photo(l.split(/\s*[:\-–]\s+/)[0]) ? `<img class="avp" src="${esc(photo(l.split(/\s*[:\-–]\s+/)[0])!)}" alt="" loading="lazy">` : team ? `<i class="av" aria-hidden="true">${esc(clean(l.split(/\s*[:\-–]\s+/)[0]).split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join("").toUpperCase())}</i>` : infoIcon(l)}<p class="in">${esc(l.replace(/^[-–•*\s]+/, ""))}</p></article>`;
    }).join("");
    const kind = team ? (t.lines.some((l) => photo(l.split(/\s*[:\-–]\s+/)[0])) ? " k-team k-car" : " k-team") : /hor[aá]rio|local|endere|contato|onde/i.test(t.title) ? " k-loc" : i === 0 ? " k-home" : "";
    const route = kind === " k-loc" ? `<a class="go rt" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pickAddress(prompt) || brand)}">Como chegar</a>` : "";
    return `<section class="s${i ? "" : " nx-cur"}${kind}" id="t${i}">${i ? `<h2>${esc(t.title)}</h2>` : ""}${i && t.lines.filter((l) => PRICE.test(l)).length >= 8 ? `<input class="sq" type="search" placeholder="Buscar em ${esc(t.title)}" aria-label="Buscar" oninput="var q=this.value.toLowerCase();this.parentNode.querySelectorAll('.g>.c').forEach(function(c){c.style.display=c.textContent.toLowerCase().indexOf(q)<0?'none':''})">` : ""}${i === 0 ? homeHead(brand, hero, t, tabs, prompt, gate, bento, routine, !!items) : ""}<div class="g">${items}</div>${route}${/^(perfil|conta|login)/i.test(t.title) ? profilePanel() : items || i === 0 ? "" : opsPanel(t.title, tabs, prompt, brand)}</section>`;
  };
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(brand)}</title><meta name="description" content="${esc([brand, ...tabs.map((t) => t.title)].join(" · ").slice(0, 160))}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(brand)}"><meta property="og:description" content="${esc([brand, ...tabs.map((t) => t.title)].join(" · ").slice(0, 160))}">${digital ? fontLink(dk) : ""}
<style>:root{--p:${color};--bg:${dark?"#0b0b0d":"#f6f7f9"};--sf:${dark?"rgba(255,255,255,.045)":"#ffffff"};--bd:${dark?"rgba(255,255,255,.09)":"rgba(15,23,42,.07)"};--tx:${dark?"#f4f4f5":"#0f172a"};--mu:${dark?"#a1a1aa":"#64748b"};--sh:${dark?"0 10px 30px -12px rgba(0,0,0,.7)":"0 8px 24px -14px rgba(15,23,42,.25)"}}*{box-sizing:border-box}body{margin:0;font-family:ui-sans-serif,system-ui,-apple-system,"SF Pro Text",sans-serif;background:var(--bg);background-image:radial-gradient(120% 60% at 100% 0,color-mix(in srgb,var(--p) ${dark?16:9}%,transparent),transparent 60%);background-attachment:fixed;color:var(--tx);padding-bottom:84px;-webkit-font-smoothing:antialiased}header{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 72%,transparent);backdrop-filter:blur(16px) saturate(160%);border-bottom:1px solid var(--bd);padding:16px 18px;font-weight:800;font-size:19px;letter-spacing:-.02em;overflow-wrap:anywhere}header::before{content:"";display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--p);margin-right:10px;box-shadow:0 0 12px var(--p);vertical-align:middle}.s{display:none;padding:18px 16px}.s.nx-cur{display:block;animation:nxin .28s ease}@keyframes nxin{from{opacity:0;transform:translateY(6px)}}h2{margin:2px 0 14px;font-size:22px;letter-spacing:-.025em;line-height:1.15;color:var(--tx)}h2::after{content:"";display:block;width:28px;height:3px;border-radius:3px;background:var(--p);margin-top:8px}.hero{width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:20px;margin-bottom:14px;box-shadow:var(--sh);border:1px solid var(--bd)}.c{position:relative;overflow:hidden;display:flex;justify-content:space-between;gap:12px;align-items:center;background:var(--sf);border:1px solid var(--bd);border-radius:18px;padding:14px;margin-bottom:10px;box-shadow:var(--sh)}.c::before{content:"";position:absolute;inset:0 0 auto;height:1px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--p) 55%,transparent),transparent);opacity:.7}.c b{display:block;font-size:15px;font-weight:700;letter-spacing:-.01em;line-height:1.3;overflow-wrap:anywhere}.c p{margin:4px 0 0;color:var(--mu);font-size:13px;line-height:1.5;overflow-wrap:anywhere}.c .tx{flex:1;min-width:0}.ic{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;font-style:normal;font-weight:800;color:var(--p);background:color-mix(in srgb,var(--p) 13%,transparent);border:1px solid color-mix(in srgb,var(--p) 25%,transparent)}.c.hl{flex-wrap:wrap;padding:18px;background:linear-gradient(145deg,color-mix(in srgb,var(--p) ${dark?22:12}%,var(--sf)),var(--sf));border-color:color-mix(in srgb,var(--p) 30%,transparent)}.c.hl b{font-size:18px}.c.hl .ac{flex-direction:row;align-items:center;justify-content:space-between;width:100%;margin-top:4px}.c.hl .pr{font-size:20px}.in{margin:0!important;padding-left:12px;border-left:3px solid var(--p);color:var(--tx)!important;font-size:14px!important}.pr{font-weight:800;color:var(--tx);white-space:nowrap;font-variant-numeric:tabular-nums;font-size:15px;letter-spacing:-.01em}.e{color:var(--mu)}.ac{display:flex;flex-direction:column;align-items:flex-end;gap:8px;flex:none}.go{border:0;border-radius:999px;padding:9px 16px;min-height:38px;background:var(--p);color:#fff;font-weight:700;font-size:13px;box-shadow:0 6px 16px -6px var(--p);transition:transform .15s}.go:active{transform:scale(.96)}.toast{position:fixed;left:16px;right:16px;bottom:92px;background:${dark?"#f4f4f5":"#0f172a"};color:${dark?"#0f172a":"#fff"};padding:13px 15px;border-radius:14px;font-size:14px;box-shadow:var(--sh);opacity:0;transform:translateY(8px);transition:.25s;pointer-events:none;z-index:9}.toast.on{opacity:1;transform:none}.f{flex-direction:column;align-items:stretch}.f input{padding:13px;border:1px solid var(--bd);border-radius:12px;background:var(--bg);color:var(--tx);font-size:15px}.f button{padding:13px;border:0;border-radius:12px;background:var(--p);color:#fff;font-weight:700}.f small{color:var(--mu)}.f select,.f textarea{padding:13px;border:1px solid var(--bd);border-radius:12px;background:var(--bg);color:var(--tx);font-size:15px;font-family:inherit}.f textarea{min-height:110px}.sls{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.sl input{display:none}.sl span{display:block;text-align:center;padding:10px 0;border:1px solid var(--bd);border-radius:10px;font-size:13px;font-weight:700}.sl input:checked+span{background:var(--p);color:#fff;border-color:var(--p)}.sos .go{min-height:56px;font-size:16px;text-align:center;text-decoration:none}.m-nav{position:fixed;bottom:0;left:0;right:0;z-index:6;display:flex;background:color-mix(in srgb,var(--bg) 80%,transparent);backdrop-filter:blur(18px) saturate(160%);border-top:1px solid var(--bd);padding-bottom:env(safe-area-inset-bottom)}.m-nav button{flex:1;min-width:0;border:0;background:none;padding:12px 4px 14px;font-size:11.5px;line-height:1.2;color:var(--mu);position:relative}.m-nav button.nx-cur{color:var(--p);font-weight:700}.m-nav button.nx-cur::before{content:"";position:absolute;top:0;left:30%;right:30%;height:3px;border-radius:0 0 3px 3px;background:var(--p)}.k-home .g{display:grid;grid-template-columns:1fr 1fr;gap:10px}.k-home .g>.c{margin:0}.k-home .g>.c[data-k=item],.k-home .g>.c.hl{grid-column:1/-1}.k-home .g>.c[data-k=info]{align-items:flex-start;min-height:88px}.k-home .g>.c[data-k=info] .in{border:0;padding:0;font-size:13px!important}.k-team .c[data-k=info]{gap:12px}.k-team .c[data-k=info]::after{content:"";order:-1;flex:none;width:46px;height:46px;border-radius:50%;background:linear-gradient(135deg,var(--p),color-mix(in srgb,var(--p) 40%,var(--sf)))}.k-team .c[data-k=info] .in{border:0;padding:0;flex:1}.k-loc .c[data-k=info] .in{font-size:15px!important}.rt{display:block;text-align:center;text-decoration:none;margin-top:6px}.x-hero{margin:-4px 0 16px}header{padding:12px 18px!important;font-size:16px!important}.hc{position:relative;overflow:hidden;border-radius:24px;min-height:220px;margin:0 0 16px;display:flex;flex-direction:column;justify-content:flex-end;padding:20px;color:#fff;background:linear-gradient(150deg,var(--p),color-mix(in srgb,var(--p) 30%,#000));box-shadow:0 20px 40px -18px color-mix(in srgb,var(--p) 55%,#000);border:1px solid var(--bd);isolation:isolate}.hc img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}.hc::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(0,0,0,.05) 20%,rgba(0,0,0,.78))}.hc h1{margin:8px 0 0;font-size:26px;line-height:1.1;letter-spacing:-.03em;overflow-wrap:anywhere}.hc .pl{display:flex;flex-wrap:wrap;gap:6px}.pi{display:inline-flex;align-items:center;gap:5px;padding:6px 11px;border-radius:999px;font-size:12px;font-weight:700;background:rgba(255,255,255,.16);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.22)}.ii{flex:none;width:36px;height:36px;border-radius:11px;display:grid;place-items:center;color:var(--p);background:color-mix(in srgb,var(--p) 13%,transparent)}.ii svg{width:18px;height:18px}.k-home .g>.c.w{grid-column:1/-1}.k-home .g>.c[data-k=info]{flex-direction:column;align-items:flex-start}.k-team .c[data-k=info] .ii{display:none}.ga{position:absolute;right:16px;bottom:16px;width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.18);backdrop-filter:blur(12px);color:#fff;font-size:20px}.hc h1{padding-right:52px}.qr{display:flex;justify-content:space-around;gap:8px;margin:0 0 18px}.qa{flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;border:0;background:none;color:var(--tx);text-decoration:none;font-size:11.5px;font-weight:600;min-width:0}.qa .ii{width:52px;height:52px;border-radius:50%;background:var(--sf);border:1px solid var(--bd);box-shadow:var(--sh)}.qa .ii svg{width:20px;height:20px}.qr .qa,.qr .qa:hover,.qr .qa:active{background:none!important;border:0!important;box-shadow:none!important;padding:0!important;border-radius:0!important;min-height:0!important;width:auto!important}.qr .qa span{color:var(--tx)!important;background:none!important}.qr .qi,.qr .qa .ii{display:grid;place-items:center;width:54px!important;height:54px!important;border-radius:50%!important;background:var(--sf)!important;border:1px solid var(--bd)!important;box-shadow:var(--sh)!important;padding:0!important}.qr .qi svg{width:28px;height:28px}.ml{font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--mu);margin:0 4px 10px}.s:not(.k-home) .g{background:var(--sf);border:1px solid var(--bd);border-radius:20px;overflow:hidden;box-shadow:var(--sh)}.s:not(.k-home) .g>.c{margin:0;border:0;border-radius:0;box-shadow:none;background:none;border-bottom:1px solid var(--bd)}.s:not(.k-home) .g>.c:last-child{border-bottom:0}.s:not(.k-home) .g>.c::before{display:none}.s:not(.k-home) .g>.c.hl{background:linear-gradient(145deg,color-mix(in srgb,var(--p) 14%,transparent),transparent)}.av{flex:none;width:48px;height:48px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:16px;color:#fff;background:linear-gradient(135deg,var(--p),color-mix(in srgb,var(--p) 45%,#000));box-shadow:0 6px 14px -6px var(--p)}.k-team .c[data-k=info]::after{display:none}.c .ac .go{min-width:92px;white-space:nowrap}.gr{display:flex;flex-direction:column;gap:2px;margin:2px 4px 14px}.gr b{font-size:24px;font-weight:800;letter-spacing:-.03em;color:var(--tx)}.gr small{font-size:13px;color:var(--mu)}.hc .pi{padding:4px 10px!important;font-size:11px!important;background:rgba(255,255,255,.18)!important;color:#fff!important;border-radius:999px!important;min-height:0!important}.hc h1{font-size:22px}.hc{min-height:300px;justify-content:space-between}.hc .gr{margin:0 0 auto;padding-right:8px}.hc .gr b{color:#fff;font-size:26px;text-shadow:0 2px 12px rgba(0,0,0,.45)}.hc .gr small{color:rgba(255,255,255,.85)}.hc .pl{margin-top:auto}.hc.nf{background:radial-gradient(120% 90% at 85% 10%,color-mix(in srgb,var(--p) 85%,#fff 15%),transparent 55%),radial-gradient(90% 70% at 0 100%,color-mix(in srgb,var(--p) 55%,#000),transparent 70%),linear-gradient(160deg,color-mix(in srgb,var(--p) 70%,#000),#07070a)}.hc.nf::before{content:"";position:absolute;inset:-30% -10% auto auto;width:70%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.28),transparent 65%);filter:blur(10px);z-index:-1}.k-home.s{padding-top:0}.x-hero{margin:0 -16px 0}.hc{border-radius:0 0 34px 34px!important;border:0!important;margin:0!important;min-height:min(62vh,440px)!important;padding:22px 20px 34px!important;box-shadow:none!important}.hc::after{background:linear-gradient(180deg,rgba(0,0,0,.25) 0,rgba(0,0,0,.05) 30%,rgba(0,0,0,.55) 70%,var(--bg) 100%)!important}.x-hero+.qr,.hc+.qr{position:static;margin:20px 0 18px!important;padding:0;border:0;background:none;backdrop-filter:none;box-shadow:none}.dt{display:block;font-size:11px;font-weight:800;letter-spacing:.14em;color:rgba(255,255,255,.75);margin-bottom:4px}.ov{display:flex;align-items:center;gap:16px;background:var(--sf);border:1px solid var(--bd);border-radius:22px;padding:16px;margin:0 0 18px;box-shadow:var(--sh)}.ov svg{flex:none;width:76px;height:76px;transform:rotate(-90deg)}.ov .tx{flex:1;min-width:0}.ov b{display:block;font-size:16px}.ov p{margin:4px 0 10px;color:var(--mu);font-size:13px}.ov .go{min-height:36px}.hk{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -16px 18px;padding:0 16px 6px}.hk .hi{flex:0 0 72%;scroll-snap-align:start;position:relative;overflow:hidden;border:1px solid var(--bd);border-radius:20px;padding:0;aspect-ratio:4/5;background:var(--sf);color:#fff;text-align:left;box-shadow:var(--sh);isolation:isolate}.hk img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}.hk .hi::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,transparent 40%,rgba(0,0,0,.82))}.hk span{position:absolute;left:14px;right:14px;bottom:14px}.hk b{display:block;font-size:18px;line-height:1.2}.hk em,.he em{font-style:normal;font-weight:800;color:color-mix(in srgb,var(--p) 55%,#fff)}.he{display:flex;flex-direction:column;gap:10px;margin:0 0 18px}.he .hi{display:flex;align-items:center;gap:14px;border:1px solid var(--bd);border-radius:18px;padding:10px;background:var(--sf);color:var(--tx);text-align:left;box-shadow:var(--sh)}.he img{flex:none;width:84px;height:84px;border-radius:14px;object-fit:cover}.he b{display:block;font-size:16px;margin-bottom:4px}.he em{color:var(--p)}</style></head>
<body data-app="tabbed" data-topo="${topo}" data-theme="${dark ? "dark" : "light"}"><script>(function(){try{var P='nx:${esc(brand.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40))}:',S=Storage.prototype,g=S.getItem,st=S.setItem,r=S.removeItem,k=function(x){x=String(x);return /^nx-(agenda|orders|perfil|msg-|ex-|ck|cart)/.test(x)?P+x:x};S.getItem=function(x){return g.call(this,k(x))};S.setItem=function(x,v){return st.call(this,k(x),v)};S.removeItem=function(x){return r.call(this,k(x))}}catch(_){}})()</script><header>${esc(brand)}</header>${tabs.map(screen).join("")}
<nav class="m-nav">${tabs.map((t, i) => `<button data-t="${i}"${i ? "" : ' class="nx-cur"'}>${navIcon(t.title, i)}${esc(t.title)}</button>`).join("")}</nav>
<style>.m-nav button svg{display:block;margin:0 auto 4px;width:22px;height:22px}.m-nav button{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ex{flex-direction:column;align-items:stretch}.exg{width:100%;aspect-ratio:1;object-fit:contain;background:#fff;border-radius:14px}.lg{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:8px}.lg input{min-width:0;padding:10px;border:1px solid var(--bd);border-radius:10px;background:var(--bg);color:var(--tx);font-size:14px}.lg .go{grid-column:1/-1}.sq{width:100%;padding:12px 14px;margin:0 0 12px;border:1px solid var(--bd);border-radius:14px;background:var(--sf);color:var(--tx);font-size:15px}.ct{flex:none;width:72px;height:72px;border-radius:14px;object-fit:cover;border:1px solid var(--bd)}.bt{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 18px}.bc{position:relative;overflow:hidden;border:1px solid var(--bd);border-radius:18px;padding:0;min-height:140px;background:var(--sf);color:#fff;text-align:left;box-shadow:var(--sh);isolation:isolate}.bc.bw{grid-column:1/-1;min-height:170px}.bc img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}.bc::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,transparent 30%,rgba(0,0,0,.8))}.bc span{position:absolute;left:14px;right:14px;bottom:12px}.bc b{display:block;font-size:15px;line-height:1.2}.bc.bw b{font-size:20px}.bc em{font-style:normal;font-weight:800;color:color-mix(in srgb,var(--p) 55%,#fff)}.hxi .hxs{background:color-mix(in srgb,var(--p) 14%,transparent);color:var(--p);font-size:11px}.pfc{justify-content:flex-start}.pfk{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px}.pfk .c{flex-direction:column;align-items:flex-start;margin:0}.pfk b{font-size:22px}.pfo{width:100%;margin-top:4px;background:var(--sf);color:var(--tx);border:1px solid var(--bd)}.sosx{border-color:color-mix(in srgb,#dc2626 40%,transparent)}.sosx .go{background:#dc2626}.avp{flex:none;width:56px;height:56px;border-radius:50%;object-fit:cover;border:2px solid var(--p)}.k-car .g{display:flex!important;overflow-x:auto;scroll-snap-type:x mandatory;gap:12px;background:none!important;border:0!important;box-shadow:none!important;padding-bottom:6px}.k-car .g>.c{flex:0 0 46%;scroll-snap-align:start;flex-direction:column;align-items:flex-start;border:1px solid var(--bd)!important;border-radius:18px!important;background:var(--sf)!important;padding:0 0 12px}.k-car .avp{width:100%;height:auto;aspect-ratio:3/4;border-radius:18px 18px 0 0;border:0}.k-car .c .in{padding:0 12px!important;border:0}</style>
<script>document.querySelectorAll('.lg').forEach(function(f){var k=f.dataset.id;try{var v=JSON.parse(localStorage.getItem(k)||'null');v&&['s','r','c'].forEach(function(n){f.elements[n].value=v[n]||''})}catch(e){}window.addEventListener('nx-state-ready',function(){try{var v=JSON.parse(localStorage.getItem(k)||'{}');['s','r','c'].forEach(function(n){f.elements[n].value=v[n]||''})}catch(_){}});f.onsubmit=function(e){e.preventDefault();localStorage.setItem(k,JSON.stringify({s:f.elements.s.value,r:f.elements.r.value,c:f.elements.c.value}));f.querySelector('.go').textContent='Salvo ✓';setTimeout(function(){f.querySelector('.go').textContent='Salvar carga'},1600)}})</script>
${digital ? digitalCss(dk, dark) + DIGITAL_JS : ""}${entryGate(brand)}<div class="toast" id="nx-toast"></div>${checkoutRuntime(WA(prompt), pixKeyFromPrompt(prompt), brand)}<script>document.addEventListener('click',function(e){var g=e.target.closest&&e.target.closest('[data-goto]');if(g){var b=document.querySelector('.m-nav button[data-t="'+g.dataset.goto+'"]');b&&b.click()}});document.querySelectorAll('.m-nav button').forEach(function(b){b.onclick=function(){document.querySelectorAll('.s,.m-nav button').forEach(function(e){e.classList.remove('nx-cur')});document.getElementById('t'+b.dataset.t).classList.add('nx-cur');b.classList.add('nx-cur');scrollTo(0,0)}})</script></body></html>`;
}

/** Itens das abas que merecem foto: serviços com preço e nomes da equipe (mesma chave que `photo()` usa). */
export function tabPhotoSubjects(prompt: string, max = 20): { items: string[]; team: string[] } {
  const declared = extractDeclaredTabs(prompt), items: string[] = [], team: string[] = [];
  // Sem abas escritas: o app de telas é montado do próprio texto → fotos das linhas com preço.
  const tabs = declared.length >= 2 ? declared : [{ title: "Catálogo", lines: String(prompt ?? "").split(/\r?\n|(?<=[.!?])\s+/).map((x) => unquote(x).replace(/\*\*/g, "").replace(/^[\s\-–•*>]+/, "").trim()).filter((x) => PRICE.test(x)) }];
  for (const t of tabs) {
    const isTeam = /barbeir|equipe|corpo|profission|m[eé]dic|time|staff|instrutor|professor|treinador|coach|personal|tatuador|cabeleireir/i.test(t.title);
    for (const l of t.lines) {
      const priced = PRICE.test(l);
      const name = clean(l.replace(PRICE, "").split(/\s*[:\-–]\s+/)[0]);
      if (!name || name.length > 60) continue;
      if (priced && !items.includes(name)) items.push(name);
      else if (!priced && isTeam && !team.includes(name)) team.push(name);
    }
  }
  const t = team.slice(0, 3);
  return { items: items.slice(0, Math.max(0, max - t.length)), team: t };
}
