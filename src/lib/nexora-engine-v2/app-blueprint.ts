import { CARD_HOOK_JS } from "./universal/app-cards";
import { isDeliveryIntent } from "./intent-judge";
/**
 * NEXORA ENGINE V2 — Planta Baixa de Aplicativo (puro).
 * A IA (opcional) sugere estrutura; todo dado comercial (produto, preço, taxa, adicional)
 * só é aceito se estiver escrito no prompt. Sem IA → leitor determinístico. Nunca lança.
 */
import { pickListItems, type AppItem } from "./apps";
import { PIX_JS, QR_JS, pixKeyFromPrompt } from "./pix";

export type BlueprintAddon = { name: string; price: number };
export type AppBlueprint = {
  appName: string;
  appType: "delivery";
  tagline: string | null;
  items: AppItem[];
  addons: BlueprintAddon[];
  deliveryFee: number | null;
  freeDeliveryOver: number | null;
  payments: string[];
  trackingSteps: string[];
  hasAdmin: boolean;
  ops?: AppOps;
  source: "ai" | "native";
};

const num = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));
const money = (n: number) => `R$ ${n.toFixed(2).replace(".", ",")}`;
const inPrompt = (p: string, n: number) => p.includes(n.toFixed(2).replace(".", ",")) || p.includes(String(n));

/** Pedido de aplicativo de delivery/pedidos (escopo do compilador de app). */
/** Nichos de entrega local expressa (motoboy) → marcador do entregador no mapa. Ordem = prioridade. */
import { nicheVocab } from "./niche-vocab";
import { centralSpec } from "./central";
const DELIVERY_NICHES: Array<[RegExp, string]> = [
  [/\b(disk[\s-]?g[aá]s|g[aá]s\s+de\s+cozinha|botij[aã]o|gal[aã]o|[aá]gua\s+mineral)\b/i, "🛢️"],
  [/\b(farm[aá]cia|drogaria|rem[eé]dios?|medicamentos?)\b/i, "💊"],
  [/\b(pet\s?shop|ra[cç][aã]o|veterin[aá]ri[ao])\b/i, "🐾"],
  [/\b(floricultura|flores|buqu[eê]s?|cestas?\s+de\s+(caf[eé]|presente))\b/i, "💐"],
  [/\b(distribuidora|dep[oó]sito\s+de\s+bebidas|disk[\s-]?(cerveja|bebidas?)|adega|conveni[eê]ncia|gelo)\b/i, "🍺"],
  [/\b(hortifr[uú]ti|sacol[aã]o|mercadinho|mercearia|supermercado|a[cç]ougue|feira)\b/i, "🛒"],
];

export function courierMarker(prompt: string): string {
  const p = String(prompt ?? "");
  return DELIVERY_NICHES.find(([re]) => re.test(p))?.[1] ?? "🛵";
}

const WB = (p: string) => `(?<!\\p{L})${p}(?!\\p{L})`;

const EXPLICIT_ECOMMERCE = new RegExp(
  WB("(?:loja\\s+(?:virtual|online)|e-?commerce|ecommerce|vender\\s+(?:online|pela\\s+internet|produtos)|cat[aá]logo\\s+de\\s+produtos|carrinho\\s+de\\s+compras|vitrine\\s+(?:virtual|online|de\\s+produtos)|frete\\s+(?:via\\s+)?(?:pac|sedex|por\\s+uf))"),
  "iu"
);

const RETAIL_STORE = new RegExp(
  WB("loja\\s+de\\s+[\\p{L}\\s]+"),
  "iu"
);

const FOOD_COURIER_OPERATION = new RegExp(
  WB("(?:(?:aplicativo|app|delivery)\\s+(?:de|para)\\s+(?:pizzaria|hamburgueria|lanchonete|restaurante|marmitaria|a[cç]aiteria|a[cç]a[ií]|sushi|comida|lanches?|pizzas?|hamb[uú]rguer\\w*|refei[cç][oõ]es)|card[aá]pio|pedidos?\\s+de\\s+comida|prato\\s+do\\s+dia|disk[\\s-]?(?:g[aá]s|bebidas?|cerveja)|botij[aã]o|gal[aã]o|[aá]gua\\s+mineral)"),
  "iu"
);

export function isCommercialStorePrompt(prompt: string): boolean {
  const p = String(prompt ?? "");
  if (EXPLICIT_ECOMMERCE.test(p)) return true;
  if (RETAIL_STORE.test(p) && !FOOD_COURIER_OPERATION.test(p)) return true;
  return false;
}

export function isApplicationPrompt(prompt: string): boolean {
  const p = String(prompt ?? "");
  if (!/\b(aplicativo|app)\b/i.test(p)) return false;
  if (isCommercialStorePrompt(p)) return false;
  if (isDeliveryIntent(p)) return true;
  // Nicho (farmácia, pet, flores...) só vira delivery com pedido explícito de delivery/motoboy — "entrega" solta não basta.
  return DELIVERY_NICHES.some(([re]) => re.test(p)) && /\b(delivery|motoboy|entregador(es)?|disk[\s-]?\w+)\b/i.test(p);
}

function appName(p: string): string {
  const q = p.match(/chamad[oa]\s+["“]([^"”]{2,40})["”]/i) ?? p.match(/chamad[oa]\s+([A-ZÀ-Ú][\wÀ-ú&-]*(?:\s+[A-ZÀ-Ú][\wÀ-ú&-]*){0,2})/);
  return q ? q[1].trim() : "Meu Delivery";
}

export function extractAddons(p: string, items: AppItem[] = []): BlueprintAddon[] {
  const out: BlueprintAddon[] = [];
  const names = new Set(items.map((i) => i.name.toLowerCase()));
  for (const m of p.matchAll(/([A-Za-zÀ-ú][A-Za-zÀ-ú ]{1,38}?)\s*\(?\+\s*R\$\s*(\d{1,4}(?:,\d{2})?)/g)) {
    const name = m[1].replace(/^(e|ou|com|de)\s+/i, "").trim();
    const price = num(m[2]);
    if (!name || names.has(name.toLowerCase()) || out.some((a) => a.name === name) || !(price > 0)) continue;
    out.push({ name: name.charAt(0).toUpperCase() + name.slice(1), price });
  }
  return out.slice(0, 12);
}

export function extractRules(p: string) {
  const fee = p.match(/taxa[^.\n]{0,50}?R\$\s*(\d{1,4}(?:,\d{2})?)/i);
  const free = p.match(/gr[aá]tis[^.\n]{0,40}?(?:acima|a partir)\s+de\s+R\$\s*(\d{1,5}(?:,\d{2})?)/i);
  const payments: string[] = [];
  if (/\bpix\b/i.test(p)) payments.push("Pix");
  if (/\bcart[aã]o\b/i.test(p)) payments.push("Cartão na entrega");
  if (/\bdinheiro\b/i.test(p)) payments.push("Dinheiro");
  // Pix vem sempre: o dono só precisa informar a chave (no pedido ou depois, pelo chat).
  if (!payments.includes("Pix")) payments.unshift("Pix");
  const chain = p.match(/(?:rastreio|acompanhamento|status)[^\n]*?([A-Za-zÀ-ú ]{3,30}(?:\s*(?:→|->|>)\s*[A-Za-zÀ-ú ]{3,30}){2,6})/i);
  const steps = chain ? chain[1].split(/\s*(?:→|->|>)\s*/).map((s) => s.trim()).filter(Boolean) : /\b(rastreio|rastrear|acompanhar|acompanhamento)\b/i.test(p) ? ["Confirmado", nicheVocab(p).prepStep, "Saiu para entrega", "Entregue"] : [];
  return {
    deliveryFee: fee ? num(fee[1]) : null,
    freeDeliveryOver: free ? num(free[1]) : null,
    payments: payments.length ? payments : ["Pix", "Dinheiro"],
    trackingSteps: steps.length ? steps : ["Confirmado", "Preparando", "Saiu para entrega", "Entregue"],
    hasAdmin: /\b(painel|cozinha|admin|administra)/i.test(p),
  };
}

export type AppCoupon = { code: string; kind: "pct" | "off"; value: number; min: number | null };
export type AppOps = { hours: string | null; eta: string | null; coupons: AppCoupon[]; pickup: boolean; whatsapp: boolean; pixKey: string; city: string };

/** Blocos universais de operação — tudo só se estiver escrito no prompt. */
export function extractOps(p: string): AppOps {
  const s = String(p ?? "");
  const h = s.match(/(?:das|de)\s+(\d{1,2})\s*h(?:\d{2})?\s*(?:às|as|a|até|-)\s*(\d{1,2})\s*h(?:\d{2})?/i);
  const eta = s.match(/(\d{1,3})\s*(?:-|a|–)\s*(\d{1,3})\s*min/i);
  const coupons: AppCoupon[] = [];
  for (const m of s.matchAll(/cupom\s*["“]?([A-Z0-9]{3,20})["”]?[^.\n]{0,40}?(?:(\d{1,2})\s*%|R\$\s*(\d{1,4}(?:,\d{2})?))(?:[^.\n]{0,40}?acima\s+de\s+R\$\s*(\d{1,5}(?:,\d{2})?))?/gi)) {
    if (coupons.some((c) => c.code === m[1].toUpperCase())) continue;
    coupons.push({ code: m[1].toUpperCase(), kind: m[2] ? "pct" : "off", value: m[2] ? Number(m[2]) : num(m[3]), min: m[4] ? num(m[4]) : null });
  }
  const city = s.match(/(?:cidade|em)\s+([A-ZÀ-Ú][a-zà-ú]+(?:\s+[A-ZÀ-Ú][a-zà-ú]+)?)\s*(?:[-\/]\s*[A-Z]{2})?/);
  return {
    hours: h ? `${h[1]}h às ${h[2]}h` : null,
    eta: eta ? `${eta[1]}-${eta[2]} min` : null,
    coupons: coupons.slice(0, 5),
    pickup: /\b(retirada|retirar|retire|balc[aã]o|take ?away)\b/i.test(s),
    whatsapp: /\bwhats\s?app\b/i.test(s),
    pixKey: pixKeyFromPrompt(s),
    city: city ? city[1] : "",
  };
}

/** Janela de entrega com +5 min de margem para atrasos comuns; sem tempo no pedido usa 30-45 min de base. */
export function etaWindow(eta: string | null): { min: number; max: number } {
  const m = String(eta ?? "").match(/(\d{1,3})\s*-\s*(\d{1,3})/);
  const a = m ? Math.min(+m[1], +m[2]) : 30, b = m ? Math.max(+m[1], +m[2]) : 45;
  return { min: a + 5, max: b + 5 };
}

/** Horário previsto de chegada a partir do momento do pedido. */
export function arrivalWindow(at: number, w: { min: number; max: number }): string {
  const f = (t: number) => { const d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
  return f(at + w.min * 60000) + " – " + f(at + w.max * 60000);
}

/** Categoria universal pelo nome do item (sem IA). */
export function itemCategory(name: string): string {
  const n = name.toLowerCase();
  const R: Array<[RegExp, string]> = [
    [/refri|suco|[aá]gua|cerveja|drink|bebida|lata|ch[aá]\b|caf[eé]|milk ?shake|soda/, "Bebidas"],
    [/sobremesa|brownie|pudim|sorvete|doce|bolo|torta|petit|a[cç]a[ií]/, "Sobremesas"],
    [/batata|fritas|onion|rings|por[cç][aã]o|nuggets|petisco|isca|mandioca|polenta/, "Porções"],
    [/pizza/, "Pizzas"],
    [/burger|hamb[uú]rguer|lanche|x-|sandu[ií]che|hot ?dog|wrap/, "Lanches"],
    [/salada|bowl|poke/, "Saladas"],
    [/marmita|prato|executivo|fil[eé]|frango|carne|peixe|massa|lasanha|risoto/, "Pratos"],
  ];
  return R.find(([r]) => r.test(n))?.[1] ?? "Outros";
}

/** Totais com cupom e retirada (mesma função roda no app gerado). */
export function computeTotals(lines: Array<{ price: number; qty: number; extras: number }>, fee: number | null, freeOver: number | null, coupon: AppCoupon | null, pickup: boolean) {
  const subtotal = Math.round(lines.reduce((s, l) => s + (l.price + l.extras) * l.qty, 0) * 100) / 100;
  const ok = !!coupon && subtotal > 0 && (coupon.min == null || subtotal >= coupon.min);
  const discount = ok ? Math.min(subtotal, Math.round((coupon!.kind === "pct" ? subtotal * coupon!.value / 100 : coupon!.value) * 100) / 100) : 0;
  const delivery = !subtotal || pickup ? 0 : freeOver != null && subtotal >= freeOver ? 0 : fee ?? 0;
  return { subtotal, discount, delivery, total: Math.round((subtotal - discount + delivery) * 100) / 100, couponOk: ok };
}

/** Leitor nativo: sempre devolve uma planta utilizável. */
export function fallbackBlueprint(prompt: string, maxItems = 60): AppBlueprint {
  // Linhas de regra (cupom, taxa, pagamento…) que têm preço não são itens do cardápio.
  // Separa "Nome - (descrição)" ANTES de qualquer filtro: o limite de tamanho vale só para o nome.
  const items = pickListItems(prompt, maxItems).map((i) => { const s = splitDesc(i.name, i.description); return { ...i, name: s.name, description: s.desc || null }; })
    .filter((i) => i.name.length <= 80 && !/\b(cupom|taxa|frete|gr[aá]tis|acima de|pagamento|chave pix|desconto|aberto|hor[aá]rio)\b/i.test(i.name));
  const tag = prompt.match(/(?:slogan|frase)\s*:?\s*["“]([^"”]{6,120})["”]/i);
  return { appName: appName(prompt), appType: "delivery", tagline: tag ? tag[1] : null, items, addons: extractAddons(prompt, items), ...extractRules(prompt), ops: extractOps(prompt), source: "native" };
}

/** Funde sugestão da IA com a planta nativa; descarta qualquer valor que não esteja no prompt. */
export function normalizeBlueprint(raw: unknown, prompt: string): AppBlueprint {
  const base = fallbackBlueprint(prompt);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const name = str(r.appName, 40);
  const addons = Array.isArray(r.addons)
    ? (r.addons as Array<Record<string, unknown>>).map((a) => ({ name: str(a?.name, 40) ?? "", price: Number(a?.price) })).filter((a) => a.name && a.price > 0 && inPrompt(prompt, a.price) && prompt.toLowerCase().includes(a.name.toLowerCase().split(" ")[0]))
    : [];
  const fee = Number(r.deliveryFee);
  const free = Number(r.freeDeliveryOver);
  const steps = Array.isArray(r.trackingSteps) ? (r.trackingSteps as unknown[]).map((s) => str(s, 30)).filter((s): s is string => !!s).slice(0, 6) : [];
  return {
    ...base,
    appName: name && prompt.includes(name) ? name : base.appName,
    tagline: base.tagline ?? (str(r.tagline, 120)),
    addons: base.addons.length >= addons.length ? base.addons : addons,
    deliveryFee: base.deliveryFee ?? (fee > 0 && inPrompt(prompt, fee) ? fee : null),
    freeDeliveryOver: base.freeDeliveryOver ?? (free > 0 && inPrompt(prompt, free) ? free : null),
    trackingSteps: steps.length >= 3 ? steps : base.trackingSteps,
    hasAdmin: base.hasAdmin || r.hasAdmin === true,
    source: "ai",
  };
}

/** Cálculo da sacola (mesma função roda no app gerado). */
export function computeBag(lines: Array<{ price: number; qty: number; extras: number }>, fee: number | null, freeOver: number | null) {
  const subtotal = Math.round(lines.reduce((s, l) => s + (l.price + l.extras) * l.qty, 0) * 100) / 100;
  const delivery = !subtotal ? 0 : freeOver != null && subtotal >= freeOver ? 0 : fee ?? 0;
  return { subtotal, delivery, total: Math.round((subtotal + delivery) * 100) / 100 };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const COLORS: Record<string, string> = { laranja: "#f97316", vermelho: "#dc2626", verde: "#16a34a", azul: "#2563eb", amarelo: "#eab308", roxo: "#7c3aed", rosa: "#db2777", vinho: "#7f1d1d", dourado: "#c8a24a" };

/** "Nome - (descrição)" vira nome limpo + descrição. */
export function splitDesc(name: string, desc?: string | null) {
  const m = name.match(/^(.+?)\s*[-–—]?\s*\(([^)]{3,})\)\s*$/);
  return m ? { name: m[1].replace(/\s*[-–—:]\s*$/, "").trim(), desc: desc || m[2].trim() } : { name, desc: desc ?? "" };
}

/** Primeira cor viva do prompt (descarta preto/branco/cinza, que viram fundo, não destaque). */
export function pickAccentHex(prompt: string): string | null {
  for (const m of String(prompt ?? "").matchAll(/#[0-9a-f]{6}\b/gi)) {
    const h = m[0];
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    if (Math.max(r, g, b) - Math.min(r, g, b) >= 60) return h;
  }
  // Cores ditas em português (primeira citada vence; ignora "predominantemente" etc.).
  const t = String(prompt ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const COLORS: [RegExp, string][] = [
    [/\b(?:rubi|vinho|bordo|marsala|carmim)\b/, "#9f1239"], [/\bvermelh[oa]\b/, "#dc2626"], [/\b(?:rosa|pink)\b/, "#ec4899"],
    [/\b(?:laranja|terracota|cobre)\b/, "#ea580c"], [/\b(?:dourad[oa]|ouro|gold)\b/, "#d4af37"], [/\b(?:amarel[oa]|ambar|mostarda)\b/, "#f59e0b"],
    [/\b(?:verde[- ]?(?:esmeralda|musgo|oliva)?|esmeralda|menta)\b/, "#10b981"], [/\b(?:turquesa|ciano|aqua)\b/, "#06b6d4"],
    [/\b(?:azul(?:[- ](?:royal|marinho|petroleo))?|safira|anil)\b/, "#2563eb"], [/\b(?:roxo|violeta|lilas|purpura|ametista)\b/, "#7c3aed"],
    [/\b(?:prata|prateado|platina)\b/, "#a8b0bb"],
  ];
  let best: { i: number; h: string } | null = null;
  for (const [re, h] of COLORS) { const m = re.exec(t); if (m && (!best || m.index < best.i)) best = { i: m.index, h }; }
  return best?.h ?? null;
}

/** Lê cores explicitamente rotuladas no prompt sem descartar neutros. */
export type PromptPalette = { bg: string | null; fg: string | null; primary: string | null; accent: string | null; rawHexes: string[] };
export function pickPromptPalette(prompt: string): PromptPalette {
  const source = String(prompt ?? "");
  const rawHexes = [...new Set((source.match(/#[0-9a-f]{3,4}(?:[0-9a-f]{2}){0,2}\\b/gi) ?? []).map(h => h.toUpperCase()))];
  const find = (labels: string[]) => {
    const escaped = labels.join("|");
    const match = new RegExp("(?:^|[\\n;,])\\s*(?:" + escaped + ")\\s*(?:da\\s+paleta\\s*)?[:=\\-]\\s*(#[0-9a-f]{3,4}(?:[0-9a-f]{2}){0,2})\\b", "i").exec(source);
    if (!match) return null;
    const hex = match[1].toUpperCase();
    if (hex.length === 4) return "#" + [...hex.slice(1)].map(c => c + c).join("");
    if (hex.length === 5) return "#" + [...hex.slice(1)].map(c => c + c).join("");
    return hex;
  };
  return {
    bg: find(["fundo", "background", "bg"]),
    fg: find(["texto", "text", "foreground", "fg"]),
    primary: find(["cor\\s+principal", "primary", "primaria", "primária"]),
    accent: find(["destaque", "accent", "cor\\s+de\\s+destaque"]),
    rawHexes,
  };
}

/** Compila a planta em app mobile autocontido (cardápio, adicionais, sacola, checkout, rastreio, painel). */
export function renderBlueprintApp(bp: AppBlueprint, opts: { prompt: string; itemImages?: Record<string, string>; appId?: string; cloud?: { url: string; key: string; app: string } | null }): string {
  const hex = pickAccentHex(opts.prompt);
  const ops = bp.ops ?? extractOps(opts.prompt);
  const word = Object.keys(COLORS).find((k) => new RegExp(`\\b${k}\\b`, "i").test(opts.prompt));
  const accent = hex ?? (word ? COLORS[word] : "#f97316");
  const dark = /\b(preto|escuro|dark)\b/i.test(opts.prompt);
  const nv = nicheVocab(opts.prompt);
  const data = {
    nv,
    id: opts.appId ?? bp.appName, name: bp.appName,
    items: bp.items.map((i) => ({ ...splitDesc(i.name, i.description), cat: (i as { category?: string | null }).category || itemCategory(splitDesc(i.name).name), price: i.price ? num(String(i.price).replace(/[^\d,.]/g, "")) : 0, img: opts.itemImages?.[i.name] ?? i.image ?? "" })),
    addons: bp.addons, eta: etaWindow(ops.eta), fee: bp.deliveryFee, free: bp.freeDeliveryOver, pays: bp.payments, steps: bp.trackingSteps, admin: bp.hasAdmin, ops, mk: courierMarker(opts.prompt), cloud: opts.cloud ?? null, ct: centralSpec(opts.prompt),
  };
  const status = [ops.hours ? `🕒 ${ops.hours}` : "", `🛵 Entrega em ${etaWindow(ops.eta).min}-${etaWindow(ops.eta).max} min`, ops.pickup ? "🏪 Retirada no local" : ""].filter(Boolean).join(" · ");
  const rules = [bp.deliveryFee != null ? `Entrega ${money(bp.deliveryFee)}` : "", bp.freeDeliveryOver != null ? `grátis acima de ${money(bp.freeDeliveryOver)}` : ""].filter(Boolean).join(" · ");
  const tabs = [["menu", nv.menuIcon, nv.menuLabel], ["bag", nv.bagIcon, nv.bagLabel], ["orders", "📦", "Pedidos"], ...(bp.hasAdmin && !opts.cloud ? [["admin", nv.staffIcon, "Painel"]] : []), ...(opts.cloud ? [["acct", "👤", "Conta"], ["admin", "📊", "Painel"]] : [])];
  const css = `:root{--a:${accent};--bg:${dark ? "#0b0b0c" : "#fafafa"};--card:${dark ? "#17171a" : "#fff"};--fg:${dark ? "#f5f5f5" : "#141414"};--mut:${dark ? "#a1a1aa" : "#6b7280"};--ln:${dark ? "#26262b" : "#e5e7eb"}}*{box-sizing:border-box;margin:0}body{font-family:Manrope,system-ui,sans-serif;background:var(--bg);color:var(--fg);padding-bottom:78px}header{position:sticky;top:0;z-index:5;background:var(--bg);padding:14px 16px;border-bottom:1px solid var(--ln)}header b{font-size:20px;color:var(--a)}header small{display:block;color:var(--mut);font-size:12px;margin-top:2px}main{max-width:640px;margin:0 auto;padding:14px}.app section{display:none!important}.app section.on{display:block!important}h2{font-size:18px;margin:6px 0 12px}.it{display:flex;gap:12px;background:var(--card);border:1px solid var(--ln);border-radius:14px;padding:10px;margin-bottom:10px;cursor:pointer}.it img,.ph{width:84px;height:84px;border-radius:10px;object-fit:cover;background:var(--ln);flex:none;display:grid;place-items:center;font-size:30px}.it p{color:var(--mut);font-size:13px;margin:4px 0}.pr{color:var(--a);font-weight:800}.btn{background:var(--a);color:#fff;border:0;border-radius:12px;padding:13px 16px;font-weight:800;font-size:15px;width:100%;cursor:pointer}.btn:disabled{opacity:.5}.ghost{background:transparent;color:var(--fg);border:1px solid var(--ln)}nav{position:fixed;bottom:0;left:0;right:0;display:flex;background:var(--card);border-top:1px solid var(--ln);z-index:6}nav button{flex:1;background:none;border:0;color:var(--mut);padding:9px 0 11px;font-size:11px;font-weight:700;cursor:pointer}nav button span{display:block;font-size:20px}nav button.on{color:var(--a)}.cnt{background:var(--a);color:#fff;border-radius:99px;padding:0 6px;font-size:10px;margin-left:2px}.ov{position:fixed;inset:0;background:#0009;display:none;align-items:flex-end;z-index:9}.ov.on{display:flex}.sh{background:var(--card);width:100%;max-height:88vh;overflow:auto;border-radius:18px 18px 0 0;padding:18px}.row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid var(--ln)}label.row{cursor:pointer}textarea,input,select{width:100%;padding:11px;border-radius:10px;border:1px solid var(--ln);background:var(--bg);color:var(--fg);font:inherit;margin:6px 0}.qty button{width:32px;height:32px;border-radius:8px;border:1px solid var(--ln);background:var(--bg);color:var(--fg);font-weight:800}.tot{font-size:18px;font-weight:800}.steps{display:flex;gap:4px;margin:10px 0}.steps i{flex:1;height:6px;border-radius:9px;background:var(--ln)}.steps i.on{background:var(--a)}.card{background:var(--card);border:1px solid var(--ln);border-radius:14px;padding:12px;margin-bottom:10px}.mut{color:var(--mut);font-size:13px}.kpi{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}.st{background:var(--card);border:1px solid var(--ln);border-left:4px solid var(--a);border-radius:12px;padding:10px 12px;margin-bottom:12px;font-size:13px;font-weight:700}.st em{font-style:normal;color:var(--a)}.chips{display:flex;gap:8px;overflow-x:auto;padding:2px 0 10px}.chips button{flex:none;border:1px solid var(--ln);background:var(--card);color:var(--fg);border-radius:99px;padding:7px 14px;font-weight:700;font-size:13px;cursor:pointer}.chips button.on{background:var(--a);border-color:var(--a);color:#fff}.g2{display:grid;grid-template-columns:2fr 1fr;gap:8px}.seg{display:flex;gap:8px;margin:6px 0}.seg button{flex:1}.qr{background:#fff;border-radius:12px;padding:8px;width:220px;max-width:100%;margin:8px auto}.qr svg{display:block;width:100%;height:auto}.pix{word-break:break-all;font-size:12px;background:var(--bg);border:1px dashed var(--a);border-radius:10px;padding:10px;margin:6px 0}.ok{color:#16a34a;font-size:13px}.er{color:#dc2626;font-size:13px}.map{height:210px;border-radius:12px;overflow:hidden;margin:8px 0;border:1px solid var(--ln);background:var(--ln)}.lnk{font-size:12px;word-break:break-all}.it{position:relative}.fv{position:absolute;top:8px;right:8px;background:var(--card);border:1px solid var(--ln);border-radius:99px;width:32px;height:32px;font-size:15px;cursor:pointer}.top{list-style:none;padding:0}.it.off{opacity:.45}.it.off .pr{color:var(--mut)}.top li{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--ln);font-size:14px}`;
  const js = `const D=JSON.parse(document.getElementById('nx-data').textContent);const K='nx-dlv-'+D.id;const S=JSON.parse(localStorage.getItem(K)||'{"bag":[],"orders":[]}');const sv=()=>localStorage.setItem(K,JSON.stringify(S));const $=s=>document.querySelector(s);const m=n=>'R$ '+n.toFixed(2).replace('.',',');const e=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');const computeBag=${computeBag.toString()};const computeTotals=${computeTotals.toString()};const arrivalWindow=${arrivalWindow.toString()};${PIX_JS};const CK=K+'-central';const CS=Object.assign({ans:{},peak:false,paused:[]},JSON.parse(localStorage.getItem(CK)||'{}'));const csv=()=>localStorage.setItem(CK,JSON.stringify(CS));let F='Todos',Q='',CP=null,PK=false;S.fav=S.fav||[];let C=null,U=null,ROLE=null,CO=[];const OL=()=>D.cloud?CO:S.orders;const MY=()=>D.cloud?CO.filter(o=>U&&o.uid===U.id):S.orders;const LAST=()=>D.steps.length-1;const sync=o=>{if(D.cloud){if(ROLE&&o.id)C.from('nx_dlv_orders').update({step:o.s}).eq('id',o.id).then(()=>{})}else sv()};
const API=(/^https?:/.test(location.protocol)?location.origin:'https://mynexora.org')+'/api/public/dlv-track';const TR={},MV={},MP={};const cl=o=>API.replace('/api/public/dlv-track','/entrega/')+o.ct;
function liveTxt(c){const t=TR[c];if(!t)return'📍 Mapa ao vivo assim que o entregador sair.';if(t.status==='entregue')return'✅ Entregue.';if(t.status!=='a_caminho'||!t.pos)return'⏳ Aguardando o entregador iniciar a rota.';if(t.signal==='stale')return'📶 Entregador em rota (última localização às '+new Date(t.posAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+').';const stuck=MV[c]&&Date.now()-MV[c].t>360000;return(stuck?'⚠️ Parado há alguns minutos · ':'🛵 A caminho')+(t.etaMin!=null?' · chega em ~'+t.etaMin+' min'+(t.km!=null?' ('+t.km.toFixed(1).replace('.',',')+' km)':''):'')}
let LL=null;function leaf(){if(window.L)return Promise.resolve(window.L);if(LL)return LL;const c=document.createElement('link');c.rel='stylesheet';c.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.appendChild(c);LL=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';s.onload=()=>ok(window.L);s.onerror=no;document.head.appendChild(s)});return LL}
const ic=(L,t)=>L.divIcon({html:'<div style="font-size:26px;line-height:1">'+t+'</div>',className:'',iconSize:[28,28],iconAnchor:[14,14]});
function glide(mk,to){const fr=mk.getLatLng(),t0=performance.now();const f=n=>{const k=Math.min(1,(n-t0)/1200);mk.setLatLng([fr.lat+(to.lat-fr.lat)*k,fr.lng+(to.lng-fr.lng)*k]);if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)}
function maps(){const els=[...document.querySelectorAll('[data-map]')];if(!els.length)return;leaf().then(L=>{els.forEach(el=>{const k=el.dataset.map;let m=MP[k];if(!m||m.el!==el){if(m)m.map.remove();const map=L.map(el,{zoomControl:false,attributionControl:true}).setView([-15.8,-47.9],4);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);m=MP[k]={el,map,mk:{},fit:false}}const list=k==='fleet'?OL().filter(o=>o.tk&&o.s<D.steps.length-1).map(o=>o.tk):[k];const pts=[];list.forEach(c=>{const t=TR[c];if(!t)return;if(t.dest){if(!m.mk['d'+c])m.mk['d'+c]=L.marker([t.dest.lat,t.dest.lng],{icon:ic(L,'🏠')}).addTo(m.map);pts.push([t.dest.lat,t.dest.lng])}if(t.pos&&t.status!=='entregue'){if(!m.mk['c'+c])m.mk['c'+c]=L.marker([t.pos.lat,t.pos.lng],{icon:ic(L,D.mk||'🛵')}).bindTooltip(k==='fleet'?'#'+t.n+(t.courier?' · '+t.courier:''):'').addTo(m.map);else glide(m.mk['c'+c],t.pos);pts.push([t.pos.lat,t.pos.lng])}});if(pts.length&&!m.fit){m.fit=true;pts.length>1?m.map.fitBounds(pts,{padding:[30,30],maxZoom:16}):m.map.setView(pts[0],15)}})}).catch(()=>els.forEach(el=>el.style.display='none'))}
let PT=null;function poll(){clearTimeout(PT);const act=OL().filter(o=>o.tk&&o.s<D.steps.length-1);if(!act.length)return;fetch(API+'?codes='+act.map(o=>o.tk).join(',')).then(r=>r.json()).then(j=>{(j.tracks||[]).forEach(t=>{const p=TR[t.code];if(t.pos&&(!MV[t.code]||!p||!p.pos||Math.abs(p.pos.lat-t.pos.lat)+Math.abs(p.pos.lng-t.pos.lng)>0.0004))MV[t.code]={t:Date.now()};TR[t.code]=t;const o=OL().find(x=>x.tk===t.code);if(o){if(t.status==='entregue'&&o.s<D.steps.length-1){o.s=D.steps.length-1;sync(o);R();return}if(t.status==='a_caminho'&&o.s<D.steps.length-2){o.s=Math.max(o.s,D.steps.length-2);sync(o);R();return}}[['lv-',''],['ad-','']].forEach(([px])=>{const el=document.getElementById(px+t.code);if(el)el.textContent=liveTxt(t.code)})});maps()}).catch(()=>{}).finally(()=>{PT=setTimeout(poll,5000)})}
function tab(t){if(t==='admin'&&D.cloud&&!ROLE)t='acct';if(t==='admin')central();if(t==='acct')acct();document.querySelectorAll('section').forEach(s=>s.classList.toggle('on',s.id===t));document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));window.scrollTo(0,0);R()}
function chips(){const cs=[...new Set(D.items.map(i=>i.cat))].concat(S.fav.length?['❤️ Favoritos']:[]);if(cs.length<2){$('#chips').style.display='none';return}$('#chips').style.display='';$('#chips').innerHTML=['Todos',...cs].map(c=>'<button class="'+(c===F?'on':'')+'" data-c="'+e(c)+'">'+e(c)+'</button>').join('');document.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{F=b.dataset.c;chips();menu()})}
const nz=x=>String(x).normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();
${CARD_HOOK_JS}function menu(){const q=nz(Q);const vis=D.items.map((it,i)=>[it,i]).filter(([it])=>(F==='Todos'||it.cat===F||(F==='❤️ Favoritos'&&S.fav.includes(it.name)))&&(!q||nz(it.name+' '+it.desc).includes(q)));$('#menuL').innerHTML=vis.map(([it,i])=>'<div class="it'+(CS.paused.includes(it.name)?' off':'')+'" data-i="'+i+'"><button class="fv" data-f="'+i+'" aria-label="Favoritar">'+(S.fav.includes(it.name)?'❤️':'🤍')+'</button>'+(it.img?'<img src="'+e(it.img)+'" alt="'+e(it.name)+'" loading="lazy">':'<div class="ph">'+D.nv.ph+'</div>')+(nxCard('dish',{name:e(it.name),detail:e(it.desc),price:CS.paused.includes(it.name)?'Esgotado hoje':m(it.price),category:e(it.cat)},{pick:''})||'<div><b>'+e(it.name)+'</b><p>'+e(it.desc)+'</p><span class="pr">'+(CS.paused.includes(it.name)?'Esgotado hoje':m(it.price))+'</span></div>')+'</div>').join('')||'<p class="mut">'+(D.items.length?'Nenhum item encontrado.':D.nv.emptyList)+'</p>';document.querySelectorAll('.it').forEach(el=>el.onclick=()=>open(+el.dataset.i));document.querySelectorAll('[data-f]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();const n=D.items[+b.dataset.f].name;S.fav=S.fav.includes(n)?S.fav.filter(x=>x!==n):S.fav.concat([n]);if(F==='❤️ Favoritos'&&!S.fav.length)F='Todos';sv();chips();menu()})}
let cur=null;function open(i){if(CS.paused.includes(D.items[i].name))return;cur=i;const it=D.items[i];$('#mT').textContent=it.name;$('#mD').textContent=it.desc;$('#mA').innerHTML=D.addons.length?'<h2>Adicionais</h2>'+D.addons.map((a,j)=>'<label class="row"><span><input type="checkbox" data-j="'+j+'" style="width:auto;margin-right:8px">'+e(a.name)+'</span><b>+ '+m(a.price)+'</b></label>').join(''):'';$('#mO').value='';$('#mQ').textContent='1';upd();$('#ov').classList.add('on');$('#mA').querySelectorAll('input').forEach(x=>x.onchange=upd)}
function ex(){return[...$('#mA').querySelectorAll('input:checked')].map(x=>D.addons[+x.dataset.j])}
function upd(){const q=+$('#mQ').textContent;$('#mAdd').textContent='Adicionar · '+m((D.items[cur].price+ex().reduce((s,a)=>s+a.price,0))*q)}
function lines(){return S.bag.map(l=>({price:l.price,qty:l.qty,extras:l.extras.reduce((s,a)=>s+a.price,0)}))}
function central(){const el=$('#admC');if(!el)return;const pend=D.ct.ask.filter(q=>!String(CS.ans[q.k]||'').trim());el.innerHTML='<div class="card"><b>🧠 Central de Inteligência</b><p class="mut">Equipe: '+D.ct.staff.map(e).join(' · ')+'</p>'+(pend.length?'<p class="mut" style="margin-top:8px">Conecte ao seu negócio ('+pend.length+' pendente'+(pend.length>1?'s':'')+'):</p>'+pend.map(q=>'<label class="mut">'+e(q.q)+'</label>'+(q.t==='yn'?'<select data-q="'+q.k+'"><option value="">—</option><option>Sim</option><option>Não</option></select>':'<input data-q="'+q.k+'" '+(q.t==='num'?'inputmode="numeric"':'')+'>')).join('')+'<button class="btn" id="cSv" style="margin-top:6px">Salvar respostas</button>':'<p class="ok" style="margin-top:6px">✅ Negócio conectado.</p><button class="btn ghost" id="cRs" style="margin-top:6px">Editar respostas</button>')+'<label class="row" style="margin-top:8px"><span>⚡ Modo pico / chuva (+15 min)</span><input type="checkbox" id="cPk" style="width:auto"'+(CS.peak?' checked':'')+'></label><p class="mut" style="margin-top:8px">Pausar itens esgotados:</p>'+D.items.map(it=>'<label class="row"><span>'+e(it.name)+'</span><input type="checkbox" data-pz="'+e(it.name)+'" style="width:auto"'+(CS.paused.includes(it.name)?' checked':'')+'></label>').join('')+'</div>';const sb=$('#cSv');if(sb)sb.onclick=()=>{el.querySelectorAll('[data-q]').forEach(x=>{if(x.value.trim())CS.ans[x.dataset.q]=x.value.trim()});csv();central()};const rs=$('#cRs');if(rs)rs.onclick=()=>{CS.ans={};csv();central()};$('#cPk').onchange=ev=>{CS.peak=ev.target.checked;csv();peak()};el.querySelectorAll('[data-pz]').forEach(x=>x.onchange=()=>{const n=x.dataset.pz;CS.paused=x.checked?CS.paused.concat([n]):CS.paused.filter(y=>y!==n);csv();menu()})}
function peak(){const b=$('#pkB');if(b)b.style.display=CS.peak?'':'none'}
function R(){const n=S.bag.reduce((s,l)=>s+l.qty,0);$('#bc').innerHTML=n?'<span class="cnt">'+n+'</span>':'';const t=computeTotals(lines(),D.fee,D.free,CP,PK);
$('#bagL').innerHTML=S.bag.length?S.bag.map((l,i)=>'<div class="card"><div class="row" style="border:0"><b>'+e(l.name)+'</b><span class="qty"><button data-d="'+i+'">−</button> '+l.qty+' <button data-u="'+i+'">+</button></span></div>'+(l.extras.length?'<p class="mut">+ '+l.extras.map(a=>e(a.name)).join(', ')+'</p>':'')+(l.obs?'<p class="mut">Obs: '+e(l.obs)+'</p>':'')+'<p class="pr">'+m((l.price+l.extras.reduce((s,a)=>s+a.price,0))*l.qty)+'</p></div>').join('')+'<div class="row"><span>Subtotal</span><b>'+m(t.subtotal)+'</b></div>'+(t.discount?'<div class="row"><span>Cupom '+e(CP.code)+'</span><b class="ok">− '+m(t.discount)+'</b></div>':'')+'<div class="row"><span>'+(PK?'Retirada':'Entrega')+'</span><b>'+(PK?'Sem taxa':t.delivery?m(t.delivery):'Grátis')+'</b></div><div class="row"><span class="tot">Total</span><span class="tot">'+m(t.total)+'</span></div>':'<p class="mut">'+D.nv.emptyBag+'</p>';$('#ck').style.display=S.bag.length?'block':'none';$('#cpW').style.display=S.bag.length&&D.ops.coupons.length?'block':'none';if(CP&&!t.couponOk&&S.bag.length)$('#cpM').innerHTML='<span class="er">Cupom '+e(CP.code)+(CP.min!=null?' vale acima de '+m(CP.min):' inválido')+'.</span>';else if(CP)$('#cpM').innerHTML='<span class="ok">Cupom '+e(CP.code)+' aplicado.</span>';
document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const l=S.bag[+b.dataset.d];l.qty--;if(!l.qty)S.bag.splice(+b.dataset.d,1);sv();R()});document.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>{S.bag[+b.dataset.u].qty++;sv();R()});
const st=(o)=>'<div class="steps">'+D.steps.map((_,k)=>'<i class="'+(k<=o.s?'on':'')+'"></i>').join('')+'</div><b>'+e(D.steps[o.s])+'</b>';
$('#ordL').innerHTML=D.cloud&&!U?'<div class="card"><p class="mut">Entre na sua conta para ver seus pedidos e acompanhar a entrega no mapa.</p><button class="btn" data-go="acct" style="margin-top:8px">Entrar ou criar conta</button></div>':MY().length?MY().slice().reverse().map(o=>'<div class="card"><div class="row" style="border:0"><b>Pedido #'+o.n+'</b><span class="pr">'+m(o.total)+'</span></div>'+st(o)+'<p class="mut">'+e(o.pay)+' · '+new Date(o.at).toLocaleString('pt-BR')+'</p>'+(o.s<D.steps.length-1?'<p class="ok">'+(o.addr==='Retirada no local'?'🏪 Pronto para retirar entre ':'🕒 Previsão de chegada: ')+arrivalWindow(o.at,D.eta)+'</p>':'')+(o.tk&&o.s<D.steps.length-1?'<div class="map" data-map="'+o.tk+'"></div><p class="mut" id="lv-'+o.tk+'">'+liveTxt(o.tk)+'</p>':'')+(o.pix?'<div class="qr">'+NXQR(o.pix)+'</div><div class="pix">'+e(o.pix)+'</div>':'')+'</div>').join(''):'<p class="mut">Você ainda não fez pedidos.</p>';
if((D.admin||D.cloud)&&$('#admK')&&(!D.cloud||ROLE)){const A=OL(),today=new Date().toDateString();const td=A.filter(o=>new Date(o.at).toDateString()===today);const w7=A.filter(o=>Date.now()-o.at<7*864e5);const run=A.filter(o=>o.s<LAST());const cli=new Set(A.map(o=>o.uid||o.wa)).size;const tk=w7.length?w7.reduce((s,o)=>s+o.total,0)/w7.length:0;const qt={};A.forEach(o=>(o.items||[]).forEach(l=>{qt[l.name]=(qt[l.name]||0)+l.qty}));const top=Object.entries(qt).sort((a,b)=>b[1]-a[1]).slice(0,5);$('#admK').innerHTML='<div class="card"><p class="mut">Pedidos hoje</p><b class="tot">'+td.length+'</b></div><div class="card"><p class="mut">Faturamento hoje</p><b class="tot">'+m(td.reduce((s,o)=>s+o.total,0))+'</b></div><div class="card"><p class="mut">Em andamento</p><b class="tot">'+run.length+'</b></div><div class="card"><p class="mut">Últimos 7 dias</p><b class="tot">'+m(w7.reduce((s,o)=>s+o.total,0))+'</b></div><div class="card"><p class="mut">Ticket médio (7 dias)</p><b class="tot">'+m(tk)+'</b></div><div class="card"><p class="mut">Clientes</p><b class="tot">'+cli+'</b></div>'+(top.length?'<div class="card" style="grid-column:1/-1"><p class="mut">Mais pedidos</p><ul class="top">'+top.map(([n,q])=>'<li><span>'+e(n)+'</span><b>'+q+'</b></li>').join('')+'</ul></div>':'');$('#admF').innerHTML=A.some(o=>o.tk&&o.s<D.steps.length-1)?'<h2>Entregadores ao vivo</h2><div class="map" data-map="fleet" style="height:260px"></div>':'';$('#admL').innerHTML=A.length?A.slice().reverse().map(o=>'<div class="card"><b>#'+o.n+' · '+e(o.name)+'</b>'+(o.email?'<p class="mut">'+e(o.email)+'</p>':'')+'<p class="mut">'+new Date(o.at).toLocaleString('pt-BR')+' · '+e(o.pay||'')+' · <b>'+m(o.total)+'</b></p><p class="mut">'+o.items.map(l=>l.qty+'x '+e(l.name)+(l.extras.length?' (+'+l.extras.map(a=>e(a.name)).join(', ')+')':'')+(l.obs?' — '+e(l.obs):'')).join('<br>')+'</p><p class="mut">'+e(o.addr)+(o.wa?' · 📱 '+e(o.wa):'')+'</p>'+st(o)+(o.ct&&o.s<D.steps.length-1?'<p class="mut" style="margin-top:6px">🛵 Link do entregador: <a class="lnk" href="'+cl(o)+'" target="_blank" rel="noopener noreferrer">'+cl(o)+'</a></p><a class="btn ghost" style="display:block;text-align:center;margin-top:6px;text-decoration:none" target="_blank" href="https://wa.me/?text='+encodeURIComponent('Entrega #'+o.n+' – '+o.addr+' – abra: '+cl(o))+'">Enviar ao entregador pelo WhatsApp</a><p class="mut" id="ad-'+o.tk+'">'+liveTxt(o.tk)+'</p>':'')+(o.s<D.steps.length-1?'<button class="btn" style="margin-top:8px" data-adv="'+(o.id||o.n)+'">Avançar para: '+e(D.steps[o.s+1])+'</button>':'')+'</div>').join(''):'<p class="mut">Nenhum pedido recebido ainda.</p>';document.querySelectorAll('[data-adv]').forEach(b=>b.onclick=()=>{const o=A.find(x=>String(x.id||x.n)===b.dataset.adv);if(!o)return;o.s++;sync(o);R()})}document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>tab(b.dataset.go));maps()}
$('#mQm').onclick=()=>{const q=+$('#mQ').textContent;if(q>1){$('#mQ').textContent=q-1;upd()}};$('#mQp').onclick=()=>{$('#mQ').textContent=+$('#mQ').textContent+1;upd()};$('#mX').onclick=()=>$('#ov').classList.remove('on');
$('#mAdd').onclick=()=>{const it=D.items[cur];S.bag.push({name:it.name,price:it.price,qty:+$('#mQ').textContent,extras:ex(),obs:$('#mO').value.trim()});sv();$('#ov').classList.remove('on');R()};
$('#cpB').onclick=()=>{const c=$('#cpI').value.trim().toUpperCase();CP=D.ops.coupons.find(x=>x.code===c)||null;if(!CP)$('#cpM').innerHTML='<span class="er">Cupom não encontrado.</span>';R()};
$('#sQ').oninput=ev=>{Q=ev.target.value;menu()};
const mode=v=>{PK=v;$('#mDl').classList.toggle('ghost',PK);$('#mPk').classList.toggle('ghost',!PK);$('#addrW').style.display=PK?'none':'block';R();chg()};$('#mDl').onclick=()=>mode(false);$('#mPk').onclick=()=>mode(true);
$('#ck').onclick=()=>{$('#pay').innerHTML=D.pays.map(p=>'<option>'+e(p)+'</option>').join('');$('#modeW').style.display=D.ops.pickup?'flex':'none';$('#ov2').classList.add('on');chg()};const chg=()=>{const v=$('#pay').value;$('#trocoW').style.display=v==='Dinheiro'?'block':'none';const t=computeTotals(lines(),D.fee,D.free,CP,PK);$('#cTot').textContent='Total: '+m(t.total);if(v==='Pix'&&D.ops.pixKey&&t.total>0){const c=NXPIX(D.ops.pixKey,D.name,D.ops.city||'BRASIL',t.total);$('#pixW').innerHTML='<p class="mut">Pague '+m(t.total)+' pelo app do seu banco: leia o QR Code ou use o copia e cola.</p><div class="qr">'+NXQR(c)+'</div><div class="pix" id="pixC">'+e(c)+'</div><button class="btn ghost" id="pixCp" type="button">Copiar código Pix</button>';$('#pixCp').onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(c);$('#pixCp').textContent='Código copiado ✓'}}else $('#pixW').innerHTML=v==='Pix'?'<p class="mut">O Pix deste estabelecimento ainda está sendo configurado. Escolha outra forma de pagamento ou finalize e combine pelo WhatsApp.</p>':''};$('#pay').onchange=chg;$('#cX').onclick=()=>$('#ov2').classList.remove('on');
$('#cOk').onclick=()=>{if(D.cloud&&!U){$('#ov2').classList.remove('on');tab('acct');$('#aM')&&($('#aM').textContent='Entre ou crie sua conta para concluir o pedido. Seus itens continuam salvos.');return}const name=$('#cN').value.trim(),wa=$('#cW').value.replace(/\\D/g,''),ru=$('#cR').value.trim(),nu=$('#cNu').value.trim(),ba=$('#cB').value.trim(),co=$('#cC').value.trim(),rf=$('#cRf').value.trim();if(!name){$('#cErr').textContent='Informe seu nome.';return}if(wa.length<10||wa.length>11){$('#cErr').textContent='Informe um WhatsApp válido com DDD.';return}if(!PK&&(!ru||!nu||!ba)){$('#cErr').textContent='Informe rua, número e bairro.';return}const addr=PK?'Retirada no local':ru+', '+nu+(co?' – '+co:'')+' – '+ba+(rf?' (Ref.: '+rf+')':'');const t=computeTotals(lines(),D.fee,D.free,CP,PK);let pay=$('#pay').value;if(pay==='Dinheiro'&&$('#cT').value.trim())pay+=' (troco para '+$('#cT').value.trim()+')';const pix=$('#pay').value==='Pix'&&D.ops.pixKey&&t.total>0?NXPIX(D.ops.pixKey,D.name,D.ops.city||'BRASIL',t.total):null;if(D.cloud){const ord={n:String(Date.now()).slice(-6),name,wa,addr,pay,pix,coupon:t.discount?CP.code:null,items:S.bag};$('#cOk').disabled=true;C.from('nx_dlv_orders').insert({app_id:D.cloud.app,data:ord,total:t.total}).select().single().then(x=>{$('#cOk').disabled=false;if(x.error){$('#cErr').textContent='Não foi possível enviar o pedido. Tente novamente.';return}const o=rowO(x.data);CO.push(o);S.bag=[];CP=null;sv();$('#ov2').classList.remove('on');$('#cErr').textContent='';tab('orders');if(!PK)fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'create',app:D.id,n:o.n,addr,city:D.ops.city||''})}).then(r=>r.json()).then(j=>{if(j.ok){o.tk=j.code;C.from('nx_dlv_orders').update({track_code:j.code}).eq('id',o.id).then(()=>{});C.from('nx_dlv_couriers').insert({order_id:o.id,app_id:D.cloud.app,courier_token:j.courier}).then(()=>{});R();poll()}}).catch(()=>{})});return}S.orders.push({n:S.orders.length+1,name,wa,addr,pay,pix,coupon:t.discount?CP.code:null,items:S.bag,total:t.total,s:0,at:Date.now()});S.bag=[];CP=null;sv();if(!PK){const o=S.orders[S.orders.length-1];fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'create',app:D.id,n:o.n,addr,city:D.ops.city||''})}).then(r=>r.json()).then(j=>{if(j.ok){o.tk=j.code;o.ct=j.courier;sv();R();poll()}}).catch(()=>{})}$('#ov2').classList.remove('on');$('#cErr').textContent='';tab('orders')};
function rowO(r){const d=r.data||{};return Object.assign({},d,{id:r.id,uid:r.user_id,email:r.buyer_email,total:+r.total,s:r.step,at:Date.parse(r.created_at),tk:r.track_code||null,ct:null})}
function cload(){if(!C||!U){CO=[];ROLE=null;const na=$('#navAdm');if(na)na.style.display='none';R();return}C.from('nx_app_roles').select('role').eq('app_id',D.cloud.app).eq('user_id',U.id).maybeSingle().then(x=>{ROLE=x.data?x.data.role:null;$('#navAdm').style.display=ROLE?'':'none';acct();R()});C.from('nx_dlv_orders').select('*').eq('app_id',D.cloud.app).order('created_at',{ascending:false}).limit(500).then(x=>{CO=(x.data||[]).map(rowO).reverse();C.from('nx_dlv_couriers').select('order_id,courier_token').eq('app_id',D.cloud.app).then(y=>{(y.data||[]).forEach(c=>{const o=CO.find(q=>q.id===c.order_id);if(o)o.ct=c.courier_token});R()});R();poll()})}
function acct(){const el=$('#acL');if(!el||!D.cloud)return;if(U){el.innerHTML='<div class="card"><b>'+e(U.email)+'</b><p class="mut">'+(ROLE==='owner'?'👑 Dono':ROLE==='admin'?'🛡️ Administrador':'Cliente')+'</p></div>'+(ROLE?'<button class="btn" data-go="admin" style="margin-bottom:8px">Abrir painel</button>':'')+'<button class="btn ghost" id="lgO">Sair</button>';$('#lgO').onclick=()=>C.auth.signOut();el.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>tab(b.dataset.go));return}el.innerHTML='<p class="mut" style="margin-bottom:6px">Entre ou crie sua conta para fazer pedidos e acompanhar a entrega.</p><input id="aE" type="email" placeholder="E-mail" autocomplete="email"><input id="aP" type="password" placeholder="Senha (mínimo 6 caracteres)" autocomplete="current-password"><button class="btn" id="aIn">Entrar</button><button class="btn ghost" id="aUp" style="margin-top:8px">Criar conta</button><p class="mut" id="aM" style="margin-top:8px"></p>';const go=up=>{const em=$('#aE').value.trim(),pw=$('#aP').value;if(!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(em)){$('#aM').textContent='Informe um e-mail válido.';return}if(pw.length<6){$('#aM').textContent='A senha precisa ter pelo menos 6 caracteres.';return}if(!C){$('#aM').textContent='Conectando... tente de novo em instantes.';return}$('#aM').textContent='Aguarde...';(up?C.auth.signUp({email:em,password:pw,options:{emailRedirectTo:location.href}}):C.auth.signInWithPassword({email:em,password:pw})).then(x=>{if(x.error){$('#aM').textContent=/invalid/i.test(x.error.message)?'E-mail ou senha incorretos.':x.error.message;return}if(!x.data.session){$('#aM').textContent='Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre.';return}})};$('#aIn').onclick=()=>go(false);$('#aUp').onclick=()=>go(true)}
if(D.cloud){import('https://esm.sh/@supabase/supabase-js@2').then(mod=>{C=mod.createClient(D.cloud.url,D.cloud.key,{auth:{storageKey:'nx_auth_'+D.cloud.app}});C.auth.getSession().then(x=>{U=x.data.session?x.data.session.user:null;acct();cload()});C.auth.onAuthStateChange((ev,s)=>{const nu=s?s.user:null;if((nu&&nu.id)!==(U&&U.id)){U=nu;ROLE=null;acct();cload()}});setInterval(()=>{if(U&&ROLE)cload()},15000)}).catch(()=>{const el=$('#acL');if(el)el.innerHTML='<p class="er">Não foi possível conectar. Verifique sua internet.</p>'})}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.t));chips();menu();peak();tab('menu');poll();`;
  const body = `<div class="app" data-app="delivery"><header><b>${esc(bp.appName)}</b><small>${esc(bp.tagline ?? rules)}</small></header><main>
<section id="menu">${status ? `<div class="st"><em>●</em> ${esc(status)}</div>` : ""}<div class="st" id="pkB" style="display:none">⚡ Alta demanda agora: entrega com até 15 min a mais.</div><input id="sQ" type="search" placeholder="🔎 ${esc(nv.search)}" aria-label="${esc(nv.search)}"><div class="chips" id="chips"></div><h2>${esc(nv.menuLabel)}</h2>${rules ? `<p class="mut" style="margin-bottom:10px">🛵 ${esc(rules)}</p>` : ""}<div id="menuL"></div></section>
<section id="bag"><h2>${esc(nv.bagLabel)}</h2><div id="bagL"></div><div id="cpW" style="margin-top:12px"><div class="g2"><input id="cpI" placeholder="Cupom de desconto"><button class="btn ghost" id="cpB" type="button">Aplicar</button></div><div id="cpM"></div></div><button class="btn" id="ck" style="margin-top:14px">Finalizar pedido</button></section>
<section id="orders"><h2>Meus pedidos</h2><div id="ordL"></div></section>
${opts.cloud ? `<section id="acct"><h2>Minha conta</h2><div id="acL"></div></section>` : ""}${bp.hasAdmin || opts.cloud ? `<section id="admin"><h2>Painel do dono</h2><div id="admC"></div><div class="kpi" id="admK"></div><div id="admF"></div><h2 style="margin-top:14px">Pedidos</h2><div id="admL"></div></section>` : ""}
</main><nav>${tabs.map(([id, ic, lb]) => `<button data-t="${id}"${id === "admin" && opts.cloud ? ' id="navAdm" style="display:none"' : ""}><span>${ic}</span>${lb}${id === "bag" ? '<i id="bc"></i>' : ""}</button>`).join("")}</nav></div>
<div class="ov" id="ov"><div class="sh"><div class="row" style="border:0"><h2 id="mT"></h2><button class="qty" id="mX" aria-label="Fechar" style="background:none;border:0;color:var(--fg);font-size:22px">✕</button></div><p class="mut" id="mD"></p><div id="mA"></div><h2 style="margin-top:12px">Observação</h2><textarea id="mO" rows="2" placeholder="Ex.: sem cebola"></textarea><div class="row qty" style="border:0"><span>Quantidade</span><span><button id="mQm">−</button> <b id="mQ">1</b> <button id="mQp">+</button></span></div><button class="btn" id="mAdd"></button></div></div>
<div class="ov" id="ov2"><div class="sh"><div class="row" style="border:0"><h2>Entrega e pagamento</h2><button id="cX" aria-label="Fechar" style="background:none;border:0;color:var(--fg);font-size:22px">✕</button></div><div class="seg" id="modeW"><button class="btn" id="mDl" type="button">🛵 Entrega</button><button class="btn ghost" id="mPk" type="button">🏪 Retirada</button></div><input id="cN" placeholder="Seu nome" autocomplete="name"><input id="cW" type="tel" inputmode="tel" placeholder="WhatsApp com DDD" autocomplete="tel"><div id="addrW"><div class="g2"><input id="cR" placeholder="Rua" autocomplete="address-line1"><input id="cNu" placeholder="Número" inputmode="numeric"></div><input id="cB" placeholder="Bairro"><input id="cC" placeholder="Complemento (opcional)"><input id="cRf" placeholder="Ponto de referência (opcional)"></div><select id="pay"></select><div id="pixW"></div><div id="trocoW"><input id="cT" placeholder="Troco para quanto? (opcional)"></div><p class="tot" id="cTot" style="margin:8px 0"></p><p id="cErr" style="color:#dc2626;font-size:13px"></p><button class="btn" id="cOk">Confirmar pedido</button></div></div>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(bp.appName)}</title><meta name="description" content="${esc(bp.tagline ?? `Peça no ${bp.appName}`)}"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;700;800&display=swap"><style>${css}</style></head><body>${body}<script type="application/json" id="nx-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script><script>${QR_JS}</script><script>${js}</script></body></html>`;
}
