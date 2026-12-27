import { editChameleon } from "../chameleon";
import { classifyEditIntent, isV2Doc } from "./route";
export { classifyEditIntent } from "./route";
/**
 * MOTOR DE EDIÇÃO V2 (puro) — edita apps/lojas do Motor de Criação V2 pelo
 * estado serializado em `#nx-data`, sem tocar no gerador (`apps.ts`).
 * Cada pedido vira operações explícitas; nada aplicado = mensagem clara do
 * que faltou (nunca "sem alterações aplicáveis" mudo).
 */
import { TRANSPARENT_JS } from "../transparent-checkout";
import { editCompiledApp, isCompiledApp } from "../saas/compiled-editor";
import { editSite, isSiteDoc } from "../site/site-editor";
import type { SchemaEvolution } from "../saas/evolution";
import { extractPaymentKeyV2, pickProviderV2, PAY_LABEL, keyHelpV2, type PayProvider } from "../payments";

export type V2Item = { name: string; price: string | null; description: string | null; image?: string | null; [k: string]: unknown };
export type V2Data = { kind: string; brand: string; lead?: string; items: V2Item[]; cloud?: { app: string; pay?: string | null; guest?: boolean } | null; visuals?: { logo?: string | null; hero?: string | null } | null; [k: string]: unknown };

export type IntegrationCard = {
  service: PayProvider;
  title: string;
  help: string;
  fields: Array<{ name: "secret"; label: string; placeholder: string; secret: true }>;
};

export type EditV2Result = {
  html: string;
  changes: string[];
  missing: string[];
  card: IntegrationCard | null;
  renamedTo: string | null;
  paymentKey: { provider: PayProvider; secret: string } | null;
  /** SaaS compilado: SQL aditivo das tabelas do app, executado pelo servidor antes de salvar. */
  schema?: SchemaEvolution | null;
};

const DATA_RE = /(<script type="application\/json" id="nx-data">)([\s\S]*?)(<\/script>)/;
const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const unq = (s: string) => s.trim().replace(/^["“'«]+|["”'».!]+$/g, "").trim();

export const isV2App = isV2Doc;

export function readData(html: string): V2Data | null {
  const m = html.match(DATA_RE);
  if (!m) return null;
  try { return JSON.parse(m[2]) as V2Data; } catch { return null; }
}

export function writeData(html: string, d: V2Data): string {
  const json = JSON.stringify(d).replace(/</g, "\\u003c");
  return html.replace(DATA_RE, (_a, o: string, _b: string, c: string) => o + json + c);
}

/* ---------------- cores ---------------- */
const COLORS: Array<[RegExp, string]> = [
  [/azul marinho|marinho/, "#1e3a8a"], [/azul claro|celeste/, "#38bdf8"], [/azul/, "#3b82f6"], [/verde limao/, "#84cc16"], [/verde/, "#22c55e"],
  [/vermelh/, "#ef4444"], [/vinho|bordo/, "#7f1d1d"], [/laranja/, "#f97316"], [/amarel/, "#eab308"], [/dourad|ouro/, "#d4af37"],
  [/rosa|pink/, "#ec4899"], [/roxo|violeta|lilas/, "#8b5cf6"], [/ciano|turquesa/, "#06b6d4"], [/marrom|bronze/, "#b07d4f"],
  [/preto|preta/, "#0b0b0d"], [/branc/, "#ffffff"], [/cinza/, "#6b7280"],
];
export function pickColor(text: string): string | null {
  const hex = text.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i);
  if (hex) return hex[0].toLowerCase();
  const t = flat(text);
  return COLORS.find(([re]) => re.test(t))?.[1] ?? null;
}
const ink = (hex: string) => {
  const h = hex.length === 4 ? "#" + [...hex.slice(1)].map((c) => c + c).join("") : hex;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#0b0b0d" : "#ffffff";
};

/** Alvos pontuais: palavra do usuário → seletor(es) reais do runtime V2. */
const TARGETS: Array<[RegExp, string, string, "bg" | "text"]> = [
  [/botao (de )?compra|botao comprar|botoes? de comprar/, "comprar", ".nx-acts button[data-buy],.nx-cko button:not(.ghost)", "bg"],
  [/botao (de )?(sacola|carrinho)|\+ ?sacola/, "sacola", ".nx-acts button[data-add]", "bg"],
  [/botoes|botao/, "botoes", ".nx-acts button,.nx-cko button:not(.ghost)", "bg"],
  [/aviso|tarja|faixa|barra de anuncio|anuncio/, "aviso", ".nx-ann", "bg"],
  [/banner|capa|destaque principal/, "banner", ".nx-shero", "bg"],
  [/categorias|pilulas|filtros/, "categorias", ".nx-chips button", "bg"],
  [/rodape/, "rodape", ".nx-foot", "bg"],
  [/barra inferior|menu inferior|barra de baixo/, "barra", ".nx-bnav", "bg"],
  [/selos?|etiquetas?/, "selos", ".nx-badge", "bg"],
  [/precos?/, "precos", ".nx-pr,.nx-prw b", "text"],
  [/titulos?|nomes? dos produtos/, "titulos", ".nx-cb h3,.nx-head", "text"],
  [/fundo|background/, "fundo", "body", "bg"],
  [/cabecalho|topo|header/, "topo", ".nx-sbar,#nx-side", "bg"],
  [/cards?|cartoes/, "cards", ".nx-pc", "bg"],
];
const STYLE_RE = /<style id="nx-edit-v2">([\s\S]*?)<\/style>/;
function upsertRule(html: string, key: string, css: string): string {
  const cur = html.match(STYLE_RE)?.[1] ?? "";
  const rules = cur.split("\n").filter((l) => l && !l.startsWith(`/*${key}*/`));
  rules.push(`/*${key}*/${css}`);
  const tag = `<style id="nx-edit-v2">${rules.join("\n")}</style>`;
  return STYLE_RE.test(html) ? html.replace(STYLE_RE, tag) : html.replace("</head>", `${tag}</head>`);
}
/** Cor global: troca a cor de destaque em todo o app (vence o tema gerado por cascata). */
function globalAccent(html: string, c: string): string {
  const k = ink(c);
  const I = "!important";
  return upsertRule(html, "accent", `:root{--nx-accent:${c}}.nx-acts button,.nx-cko button:not(.ghost){background:${c}${I};color:${k}${I};border-color:${c}${I}}.nx-ann{background:${c}${I};color:${k}${I}}`);
}

/* ---------------- produtos ---------------- */
const PRICE = /R\$\s*\d{1,3}(?:\.\d{3})*(?:,\d{2})?|\d+(?:,\d{2})/i;
const fmtPrice = (raw: string) => {
  const n = Number(raw.replace(/R\$\s*/i, "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? "R$ " + n.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".") : null;
};
function findItem(items: V2Item[], text: string): number {
  const t = flat(text);
  let best = -1, score = 0;
  items.forEach((it, i) => {
    const n = flat(it.name);
    if (t.includes(n)) { if (n.length + 100 > score) { best = i; score = n.length + 100; } return; }
    const words = n.split(/\s+/).filter((w) => w.length > 3);
    const hit = words.filter((w) => t.includes(w)).length;
    if (hit >= Math.max(1, Math.ceil(words.length / 2)) && hit > score) { best = i; score = hit; }
  });
  return best;
}
const ORD: Record<string, number> = { primeir: 1, segund: 2, terceir: 3, quart: 4, quint: 5, sext: 6, setim: 7, oitav: 8, non: 9, decim: 10 };
const NOUN = "(?:roupa|produto|item|pe[cç]a|modelo|op[cç][aã]o|card)";
/** Índice por posição ("roupa 1", "produto 2", "o segundo produto"); -1 se não houver. */
export function positionalIndex(text: string, count: number): number {
  const t = flat(text);
  const m = t.match(new RegExp(`\\b${flat(NOUN)}s?\\s*(?:n[ºo°]?\\s*|numero\\s*)?(\\d{1,2})\\b`)) ?? t.match(/\b(?:n[ºo°]|numero|#)\s*(\d{1,2})\b/);
  let n = m ? Number(m[1]) : 0;
  if (!n) { const o = t.match(/\b(primeir|segund|terceir|quart|quint|sext|setim|oitav|non|decim)[oa]s?\b/); if (o) n = ORD[o[1]]; }
  if (!n && /\b(ultim[oa])\b/.test(t)) n = count;
  return n >= 1 && n <= count ? n - 1 : -1;
}
function resolveItem(items: V2Item[], text: string): number {
  const p = positionalIndex(text, items.length);
  return p >= 0 ? p : findItem(items, text);
}
const cap1 = (s: string) => s.replace(/\s+/g, " ").trim().replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
/** Renomeia produtos em lote: "nome da roupa 1 para X, o da roupa 2 para Y e da 3 para Z". */
export function batchRenames(prompt: string, count: number): Array<[number, string]> {
  const res: Array<[number, string]> = [];
  const re = new RegExp(`(?:${NOUN}s?\\s*|\\b)(?:n[ºo°]?\\s*)?(\\d{1,2})\\s+(?:para|pra|por|como|vira|=)\\s+(.+?)(?=\\s*(?:,|;|\\.|\\s+e\\s+)?\\s*(?:(?:e\\s+)?(?:o|a)?\\s*(?:nome\\s+)?(?:d[aoe]s?\\s+)?(?:${NOUN}s?\\s*)?(?:n[ºo°]?\\s*)?\\d{1,2}\\s+(?:para|pra|por|como|vira|=))|\\s+e\\s+para\\s+|[\\n;]|$)`, "giu");
  for (const m of prompt.matchAll(re)) {
    const i = Number(m[1]) - 1;
    const name = cap1(unq(m[2]).replace(/[,.]+$/, "").replace(/\s+e\s+(?:o|a|os|as)$/i, ""));
    if (i >= 0 && i < count && name.length >= 2 && name.length <= 60 && !res.some(([j]) => j === i)) res.push([i, name]);
  }
  return res;
}
const NUM_WORDS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };
function avgPrice(items: V2Item[]): string | null {
  const v = items.map((x) => Number((x.price ?? "").replace(/[^\d,]/g, "").replace(",", "."))).filter((n) => n > 0);
  if (!v.length) return null;
  return fmtPrice((Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100).toFixed(2).replace(".", ","));
}

/** "crie uma aba Galeria com: Corte, Barba" → nova tela + botão na barra inferior. */
export function addTabV2(html: string, prompt: string): { html: string; msg: string } | null {
  if (!/<nav class="m-nav">/.test(html)) return null;
  const m = prompt.match(/\b(?:cri\w*|adicion\w*|inclu\w*|coloc\w*|bot\w*|quero)\s+(?:uma\s+)?(?:nova\s+)?aba\s+(?:chamada\s+|de\s+|:\s*)?["“]?([^"”\n:,.]{2,30}?)["”]?\s*(?:(?:com|contendo|:)\s*:?\s*([\s\S]+))?$/i);
  if (!m) return null;
  const title = cap1(m[1].trim());
  if (new RegExp(`data-t="\\d+"[^>]*>(?:<svg[\\s\\S]*?</svg>)?${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</button>`, "i").test(html)) return null;
  const n = (html.match(/<section class="s[^"]*" id="t\d+"/g) ?? []).length;
  const lines = (m[2] ?? "").split(/\r?\n|;|,(?![^(]*\))/).map((x) => x.replace(/^[\s\-–•*]+/, "").trim()).filter(Boolean).slice(0, 20);
  const cards = lines.length
    ? lines.map((l) => `<article class="c" data-k="info" data-d="${escHtml(l)}"><div class="tx"><b>${escHtml(l)}</b></div></article>`).join("")
    : `<article class="c w" data-k="info"><div class="tx"><b>${escHtml(title)}</b><p>Em breve — envie pelo chat o que deve aparecer aqui.</p></div></article>`;
  const sec = `<section class="s" id="t${n}"><h2>${escHtml(title)}</h2><div class="g">${cards}</div></section>`;
  const out = html.replace(/<nav class="m-nav">([\s\S]*?)<\/nav>/, (_a, inner) => `${sec}\n<nav class="m-nav">${inner}<button data-t="${n}">${escHtml(title)}</button></nav>`);
  return { html: out, msg: `Aba "${title}" criada${lines.length ? ` com ${lines.length} item(ns)` : ""}.` };
}

/* ---------------- motor ---------------- */
export function editV2(html: string, prompt: string, assetUrls: string[] = []): EditV2Result {
  const out: EditV2Result = { html, changes: [], missing: [], card: null, renamedTo: null, paymentKey: null };
  const intent = classifyEditIntent(prompt, assetUrls.length);
  if (intent === "question") { out.missing.push("Este pedido parece uma pergunta, não uma alteração. Pergunte sobre o sistema no chat ou diga diretamente o que deseja mudar."); return out; }
  // Camaleão: apps utilitários editam categorias/campos/nome/cor sem perder o que o usuário salvou.
  if (html.includes('id="nx-cham"')) { const c = editChameleon(html, prompt); if (c) { out.html = c.html; out.changes.push(...c.changes); } else out.missing.push("não entendi o ajuste — tente: adicione a categoria X, mude a categoria X para Y, adicione um campo X"); return out; }
  // SaaS compilado: mídia só entra quando o contrato tiver um destino de imagem explícito; não inventamos um campo.
  if (isCompiledApp(html)) {
    if (intent === "media") { out.missing.push("não encontrei um campo de imagem compatível neste contrato modular; diga em qual tela e campo a imagem deve aparecer"); return out; }
    const c = editCompiledApp(html, prompt, pickColor);
    if (assetUrls.length) c.missing.push("A alteração estrutural/visual foi aplicada, mas o anexo não foi incorporado: indique um campo de imagem compatível para receber o arquivo.");
    return { ...out, ...c };
  }
  // Site livre / vitrine: altera o estado salvo e remonta pelo compilador do site.
  if (isSiteDoc(html)) return { ...out, ...editSite(html, prompt, pickColor, assetUrls) };
  // 0) Evolução: nova aba em app com barra inferior (aditivo, sem regerar o app).
  const tab = addTabV2(html, prompt);
  if (tab) { out.html = tab.html; out.changes.push(tab.msg); return out; }
  const d = readData(html);
  if (!d) { out.missing.push("não encontrei os dados do aplicativo nesta versão"); return out; }
  const t = flat(prompt);
  let dirty = false;

  // 1) Integração de pagamento (chave colada OU pedido sem chave → card).
  const key = extractPaymentKeyV2(prompt);
  if (key) { out.paymentKey = key; out.changes.push(`Chave do ${PAY_LABEL[key.provider]} recebida para validação.`); }
  else if (/\b(integr\w*|ativ\w*|conect\w*|configur\w*|adicion\w*|colocar|quero)\b[^.]*\b(pagamento|pagamentos|checkout|mercado ?pago|stripe|asaas|pix|cartao)\b/.test(t) || /\b(pagamento|checkout) online\b/.test(t)) {
    const p = pickProviderV2(prompt) ?? "mercadopago";
    out.card = { service: p, title: `Conectar ${PAY_LABEL[p]}`, help: keyHelpV2(p), fields: [{ name: "secret", label: p === "stripe" ? "Chave secreta" : p === "asaas" ? "Chave de API" : "Access Token", placeholder: p === "stripe" ? "sk_live_..." : p === "asaas" ? "$aact_..." : "APP_USR-...", secret: true }] };
    out.changes.push(`Abri o formulário para conectar o ${PAY_LABEL[p]}.`);
  }

  // 1b) Renomear produtos (posição ou nome atual, vários por frase).
  let itemRenamed = false;
  if (/\b(nome|renomei\w*|chamar|chama)\b/.test(t) && new RegExp(`\\b${flat(NOUN)}s?\\b|\\b(?:d[aoe]s?)\\s+\\d{1,2}\\b`).test(t)) {
    for (const [i, name] of batchRenames(prompt, d.items.length)) {
      if (d.items[i].name === name) continue;
      out.changes.push(`Produto ${i + 1} renomeado de "${d.items[i].name}" para "${name}".`);
      d.items[i].name = name; dirty = true; itemRenamed = true;
    }
  }
  if (!itemRenamed) { const rn = prompt.match(/(?:mud\w*|troc\w*|alter\w*|renomei\w*)\s+(?:o\s+)?(?:nome\s+)?(?:d[aoe]\s+)?(.{2,60}?)\s+(?:para|pra|por)\s+(.{2,60})/i);
    if (rn && !/\b(loja|site|app|aplicativo|projeto|marca|empresa)\b/i.test(rn[1]) && !/\b(pre[cç]o|valor|cor|foto|imagem|slogan|frase)\b/i.test(rn[1])) {
      const i = findItem(d.items, rn[1]);
      const name = cap1(unq(rn[2].split(/[\n;]/)[0]));
      if (i >= 0 && name && !PRICE.test(name)) { out.changes.push(`Produto "${d.items[i].name}" renomeado para "${name}".`); d.items[i].name = name; dirty = true; itemRenamed = true; }
    } }

  // 2) Nome da loja.
  const nm = itemRenamed ? null : prompt.match(/(?:mud\w*|troc\w*|alter\w*|renomei\w*|coloc\w*|quero|bot\w*|deix\w*)\s+(?:o\s+)?(?:nome|t[íi]tulo)\s+(?:d[aoe]\s+(?:loja|site|app|aplicativo|projeto|marca|empresa)\s*)?(?:para|pra|por|como|de|:)\s*(.{2,60})/i)
    ?? prompt.match(/\b(?:nome|t[íi]tulo)\s+(?:d[aoe]\s+(?:loja|site|marca|app|empresa)\s*)?(?:é|:|agora\s+é)\s*(.{2,60})/i)
    ?? prompt.match(/\b(?:renomei\w*)\s+(?:a\s+loja|o\s+site|o\s+app|o\s+projeto)?\s*(?:para|pra|como)\s+(.{2,60})/i)
    ?? prompt.match(/\b(?:a\s+loja|o\s+site|o\s+app|a\s+marca)\s+(?:agora\s+)?(?:vai\s+se\s+chamar|se\s+chama|passa\s+a\s+se\s+chamar)\s+(.{2,60})/i);
  if (nm) {
    const name = unq(nm[1].split(/\s+e\s+(?:a|o|mud|troc)|[\n;]/i)[0]);
    if (name && name !== d.brand) {
      const old = d.brand;
      d.brand = name; dirty = true; out.renamedTo = name;
      out.html = out.html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escHtml(name)}</title>`).replace(/(<meta property="og:title" content=")[^"]*/, `$1${escHtml(name)}`);
      out.changes.push(`Nome mudou de "${old}" para "${name}".`);
    }
  }

  // 3) Slogan / frase.
  const sl = prompt.match(/\b(?:slogan|frase(?: principal)?|subtitulo|subtítulo|descri[cç][aã]o da loja)\s*(?:para|pra|por|:|é)\s*(.{3,160})/i);
  if (sl) { d.lead = unq(sl[1]); dirty = true; out.html = out.html.replace(/(<meta name="description" content=")[^"]*/, `$1${escHtml(d.lead)}`).replace(/(<meta property="og:description" content=")[^"]*/, `$1${escHtml(d.lead)}`); out.changes.push(`Slogan atualizado para "${d.lead}".`); }

  // 4) Produtos: remover, preço, adicionar.
  if (/\b(remov\w*|exclu\w*|apag\w*|tir\w*|delet\w*)\b/.test(t) && !/\bfoto|imagem\b/.test(t)) {
    const i = resolveItem(d.items, prompt);
    if (i >= 0) { out.changes.push(`Produto "${d.items[i].name}" removido.`); d.items.splice(i, 1); dirty = true; }
    else if (/\bproduto\b/.test(t)) out.missing.push("não identifiquei qual produto remover — escreva o nome como aparece na loja");
  }
  const priceChange = /\b(preco|valor|custa\w*)\b/.test(t) && /\b(muda|troca|altera|coloca|deixa|para|pra|por)\w*\b/.test(t);
  if (priceChange && !/\badicion|novo produto|inclu/.test(t)) {
    const i = resolveItem(d.items, prompt);
    const pm = prompt.match(new RegExp(`(?:para|pra|por|a|em)\\s*(${PRICE.source}|\\d{1,5}(?:[.,]\\d{1,2})?)\\s*(?:reais)?\\s*$`, "i")) ?? prompt.match(new RegExp(`(?:para|pra|por)\\s*(${PRICE.source}|\\d{1,5}(?:[.,]\\d{1,2})?)`, "i"));
    const p = pm ? fmtPrice(pm[1]) : null;
    if (i >= 0 && p) { out.changes.push(`Preço de "${d.items[i].name}" mudou de ${d.items[i].price ?? "—"} para ${p}.`); d.items[i].price = p; dirty = true; }
    else out.missing.push(i < 0 ? "não identifiquei de qual produto mudar o preço" : "não encontrei o novo preço (ex.: para R$ 199,90)");
  }
  const add = prompt.match(/\b(?:adicion\w*|inclu\w*|cri\w*|coloca\w*)\s+(?:um|uma|o|a)?\s*(?:novo\s+)?(?:produto\s*:?\s*)?(.{2,80}?)\s+(?:por|a|de|custando|valor)\s+(R\$\s*[\d.,]+|\d+,\d{2})/i);
  if (add && !/\bpreco\b/.test(t)) {
    const name = unq(add[1]); const p = fmtPrice(add[2]);
    if (name && p && findItem(d.items, name) < 0) { d.items.push({ name, price: p, description: null, image: assetUrls[0] ?? null }); dirty = true; out.changes.push(`Produto "${name}" adicionado por ${p}.`); }
  }
  // 4b) "adiciona mais 2 produtos" — cria vagas com o preço médio da loja (sem inventar nomes).
  const addN = !add ? t.match(/\b(?:adicion\w*|inclu\w*|cri\w*|coloc\w*|bot\w*|poe|ponha)\s+(?:mais\s+)?(\d{1,2}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)\s+(?:nov[oa]s?\s+)?(produtos?|itens?|item|roupas?|pecas?|modelos?)\b/) : null;
  if (addN) {
    const n = Math.min(10, Number(addN[1]) || NUM_WORDS[addN[1]] || 0);
    const base = d.items.at(-1);
    const word = cap1(addN[2].replace(/s$/, "").replace(/^ite$/, "item").replace(/^itens?$/, "item").replace(/^peca$/, "peça"));
    const price = avgPrice(d.items);
    for (let k = 0; k < n; k++) {
      const name = `${word} ${d.items.length + 1}`;
      d.items.push({ ...(base ?? {}), name, price, description: null, image: assetUrls[k] ?? base?.image ?? null } as V2Item);
    }
    if (n) { dirty = true; out.changes.push(`${n} produto(s) adicionado(s)${price ? ` com preço ${price}` : ""} — mude nome, preço e foto pelo chat quando quiser.`); }
  }

  // 5) Foto anexada → produto, banner ou logo (URL exata, sem filtros).
  if (assetUrls.length && /\b(foto|imagem|banner|capa|logo|fundo|anex\w*|essa|esta)\b/.test(t) && !out.changes.some((c) => c.startsWith("Produto \""))) {
    const url = assetUrls[0];
    d.visuals = d.visuals ?? {};
    if (/\blogo\b/.test(t)) { d.visuals.logo = url; dirty = true; out.changes.push("Logo trocada pela imagem anexada."); }
    else if (/\b(banner|capa|fundo|principal|destaque)\b/.test(t)) { d.visuals.hero = url; dirty = true; out.changes.push("Banner trocado pela imagem anexada."); }
    else {
      const i = findItem(d.items, prompt);
      if (i >= 0) { d.items[i].image = url; dirty = true; out.changes.push(`Foto de "${d.items[i].name}" trocada pela imagem anexada.`); }
      else out.missing.push("diga onde vai a imagem: no banner, na logo ou em qual produto");
    }
  } else if (!assetUrls.length && /\b(troc|mud)\w*\b[^.]*\b(foto|imagem)\b[^.]*\b(essa|esta|anexad\w*)\b/.test(t)) {
    out.missing.push("não chegou nenhuma imagem anexada — anexe a foto e envie de novo");
  }

  // 6) Cores — pontual (alvo citado) ou global.
  const color = pickColor(prompt);
  if (color && /\b(cor|cores|colori\w*|pint\w*|deix\w*|mud\w*|troc\w*|tema|azul|verde|vermelh\w*|preto|branc\w*|amarel\w*|rosa|roxo|laranja|dourad\w*)\b/.test(t)) {
    const tg = TARGETS.find(([re]) => re.test(t));
    if (tg && !/\b(site|loja|app) (todo|inteir\w*)\b|\bcor principal\b|\btema\b/.test(t)) {
      const [, key2, sel, mode] = tg;
      const css = mode === "text" ? `${sel}{color:${color}!important}` : `${sel}{background:${color}!important;color:${ink(color)}!important;border-color:${color}!important}`;
      out.html = upsertRule(out.html, key2, css);
      out.changes.push(`Cor de "${key2}" alterada para ${color}.`);
    } else { out.html = globalAccent(out.html, color); out.changes.push(`Cor principal do site alterada para ${color}.`); }
  }

  if (dirty) out.html = writeData(out.html, d);
  if (!out.changes.length && !out.missing.length) out.missing.push("não entendi o que mudar. Exemplos: \"mude o nome para X\", \"deixe o botão comprar verde\", \"troque a foto do produto Y por essa\", \"mude o preço do Y para R$ 99,90\", \"quero integrar o pagamento\"");
  return out;
}

/** Ativa o pagamento online numa loja já criada (só depois da chave verificada). */
export function enablePaymentInHtml(html: string): string | null {
  const d = readData(html);
  if (!d?.cloud) return null;
  d.cloud.pay = "/api/public/app-pay";
  const out = writeData(html, d);
  // Lojas antigas ganham a gaveta Pix/Cartão sem regerar o app.
  return d.kind === "store" && !out.includes('id="nx-tpay"') ? out.replace(/<\/body>/i, `<script id="nx-tpay">${TRANSPARENT_JS}</script></body>`) : out;
}
