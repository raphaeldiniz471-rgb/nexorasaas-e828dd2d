/**
 * NEXORA ENGINE V2 — Planta Baixa de Aplicativo (puro).
 * A IA (opcional) sugere estrutura; todo dado comercial (produto, preço, taxa, adicional)
 * só é aceito se estiver escrito no prompt. Sem IA → leitor determinístico. Nunca lança.
 */
import { pickListItems, type AppItem } from "./apps";
import { PIX_JS, pixKeyFromPrompt } from "./pix";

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
export function isApplicationPrompt(prompt: string): boolean {
  const p = String(prompt ?? "");
  return /\b(aplicativo|app)\b/i.test(p) && /\b(delivery|card[aá]pio|lanchonete|hamburgueria|pizzaria|restaurante|a[cç]aiteria|marmitaria|pedidos?\s+de\s+comida)\b/i.test(p);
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
  const chain = p.match(/(?:rastreio|acompanhamento|status)[^\n]*?([A-Za-zÀ-ú ]{3,30}(?:\s*(?:→|->|>)\s*[A-Za-zÀ-ú ]{3,30}){2,6})/i);
  const steps = chain ? chain[1].split(/\s*(?:→|->|>)\s*/).map((s) => s.trim()).filter(Boolean) : /\b(rastreio|rastrear|acompanhar|acompanhamento)\b/i.test(p) ? ["Confirmado", "Na cozinha", "Saiu para entrega", "Entregue"] : [];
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
export function fallbackBlueprint(prompt: string): AppBlueprint {
  const items = pickListItems(prompt);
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
  return null;
}

/** Compila a planta em app mobile autocontido (cardápio, adicionais, sacola, checkout, rastreio, painel). */
export function renderBlueprintApp(bp: AppBlueprint, opts: { prompt: string; itemImages?: Record<string, string>; appId?: string }): string {
  const hex = pickAccentHex(opts.prompt);
  const word = Object.keys(COLORS).find((k) => new RegExp(`\\b${k}\\b`, "i").test(opts.prompt));
  const accent = hex ?? (word ? COLORS[word] : "#f97316");
  const dark = /\b(preto|escuro|dark)\b/i.test(opts.prompt);
  const data = {
    id: opts.appId ?? bp.appName,
    items: bp.items.map((i) => ({ ...splitDesc(i.name, i.description), price: i.price ? num(String(i.price).replace(/[^\d,.]/g, "")) : 0, img: opts.itemImages?.[i.name] ?? i.image ?? "" })),
    addons: bp.addons, fee: bp.deliveryFee, free: bp.freeDeliveryOver, pays: bp.payments, steps: bp.trackingSteps, admin: bp.hasAdmin,
  };
  const rules = [bp.deliveryFee != null ? `Entrega ${money(bp.deliveryFee)}` : "", bp.freeDeliveryOver != null ? `grátis acima de ${money(bp.freeDeliveryOver)}` : ""].filter(Boolean).join(" · ");
  const tabs = [["menu", "🍔", "Cardápio"], ["bag", "🛍️", "Sacola"], ["orders", "📦", "Pedidos"], ...(bp.hasAdmin ? [["admin", "👨‍🍳", "Painel"]] : [])];
  const css = `:root{--a:${accent};--bg:${dark ? "#0b0b0c" : "#fafafa"};--card:${dark ? "#17171a" : "#fff"};--fg:${dark ? "#f5f5f5" : "#141414"};--mut:${dark ? "#a1a1aa" : "#6b7280"};--ln:${dark ? "#26262b" : "#e5e7eb"}}*{box-sizing:border-box;margin:0}body{font-family:Manrope,system-ui,sans-serif;background:var(--bg);color:var(--fg);padding-bottom:78px}header{position:sticky;top:0;z-index:5;background:var(--bg);padding:14px 16px;border-bottom:1px solid var(--ln)}header b{font-size:20px;color:var(--a)}header small{display:block;color:var(--mut);font-size:12px;margin-top:2px}main{max-width:640px;margin:0 auto;padding:14px}.app section{display:none!important}.app section.on{display:block!important}h2{font-size:18px;margin:6px 0 12px}.it{display:flex;gap:12px;background:var(--card);border:1px solid var(--ln);border-radius:14px;padding:10px;margin-bottom:10px;cursor:pointer}.it img,.ph{width:84px;height:84px;border-radius:10px;object-fit:cover;background:var(--ln);flex:none;display:grid;place-items:center;font-size:30px}.it p{color:var(--mut);font-size:13px;margin:4px 0}.pr{color:var(--a);font-weight:800}.btn{background:var(--a);color:#fff;border:0;border-radius:12px;padding:13px 16px;font-weight:800;font-size:15px;width:100%;cursor:pointer}.btn:disabled{opacity:.5}.ghost{background:transparent;color:var(--fg);border:1px solid var(--ln)}nav{position:fixed;bottom:0;left:0;right:0;display:flex;background:var(--card);border-top:1px solid var(--ln);z-index:6}nav button{flex:1;background:none;border:0;color:var(--mut);padding:9px 0 11px;font-size:11px;font-weight:700;cursor:pointer}nav button span{display:block;font-size:20px}nav button.on{color:var(--a)}.cnt{background:var(--a);color:#fff;border-radius:99px;padding:0 6px;font-size:10px;margin-left:2px}.ov{position:fixed;inset:0;background:#0009;display:none;align-items:flex-end;z-index:9}.ov.on{display:flex}.sh{background:var(--card);width:100%;max-height:88vh;overflow:auto;border-radius:18px 18px 0 0;padding:18px}.row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid var(--ln)}label.row{cursor:pointer}textarea,input,select{width:100%;padding:11px;border-radius:10px;border:1px solid var(--ln);background:var(--bg);color:var(--fg);font:inherit;margin:6px 0}.qty button{width:32px;height:32px;border-radius:8px;border:1px solid var(--ln);background:var(--bg);color:var(--fg);font-weight:800}.tot{font-size:18px;font-weight:800}.steps{display:flex;gap:4px;margin:10px 0}.steps i{flex:1;height:6px;border-radius:9px;background:var(--ln)}.steps i.on{background:var(--a)}.card{background:var(--card);border:1px solid var(--ln);border-radius:14px;padding:12px;margin-bottom:10px}.mut{color:var(--mut);font-size:13px}.kpi{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}`;
  const js = `const D=JSON.parse(document.getElementById('nx-data').textContent);const K='nx-dlv-'+D.id;const S=JSON.parse(localStorage.getItem(K)||'{"bag":[],"orders":[]}');const sv=()=>localStorage.setItem(K,JSON.stringify(S));const $=s=>document.querySelector(s);const m=n=>'R$ '+n.toFixed(2).replace('.',',');const e=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');const computeBag=${computeBag.toString()};
function tab(t){document.querySelectorAll('section').forEach(s=>s.classList.toggle('on',s.id===t));document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));window.scrollTo(0,0);R()}
function menu(){$('#menuL').innerHTML=D.items.map((it,i)=>'<div class="it" data-i="'+i+'">'+(it.img?'<img src="'+e(it.img)+'" alt="'+e(it.name)+'" loading="lazy">':'<div class="ph">🍽️</div>')+'<div><b>'+e(it.name)+'</b><p>'+e(it.desc)+'</p><span class="pr">'+m(it.price)+'</span></div></div>').join('')||'<p class="mut">Nenhum item no cardápio.</p>';document.querySelectorAll('.it').forEach(el=>el.onclick=()=>open(+el.dataset.i))}
let cur=null;function open(i){cur=i;const it=D.items[i];$('#mT').textContent=it.name;$('#mD').textContent=it.desc;$('#mA').innerHTML=D.addons.length?'<h2>Adicionais</h2>'+D.addons.map((a,j)=>'<label class="row"><span><input type="checkbox" data-j="'+j+'" style="width:auto;margin-right:8px">'+e(a.name)+'</span><b>+ '+m(a.price)+'</b></label>').join(''):'';$('#mO').value='';$('#mQ').textContent='1';upd();$('#ov').classList.add('on');$('#mA').querySelectorAll('input').forEach(x=>x.onchange=upd)}
function ex(){return[...$('#mA').querySelectorAll('input:checked')].map(x=>D.addons[+x.dataset.j])}
function upd(){const q=+$('#mQ').textContent;$('#mAdd').textContent='Adicionar · '+m((D.items[cur].price+ex().reduce((s,a)=>s+a.price,0))*q)}
function lines(){return S.bag.map(l=>({price:l.price,qty:l.qty,extras:l.extras.reduce((s,a)=>s+a.price,0)}))}
function R(){const n=S.bag.reduce((s,l)=>s+l.qty,0);$('#bc').innerHTML=n?'<span class="cnt">'+n+'</span>':'';const t=computeBag(lines(),D.fee,D.free);
$('#bagL').innerHTML=S.bag.length?S.bag.map((l,i)=>'<div class="card"><div class="row" style="border:0"><b>'+e(l.name)+'</b><span class="qty"><button data-d="'+i+'">−</button> '+l.qty+' <button data-u="'+i+'">+</button></span></div>'+(l.extras.length?'<p class="mut">+ '+l.extras.map(a=>e(a.name)).join(', ')+'</p>':'')+(l.obs?'<p class="mut">Obs: '+e(l.obs)+'</p>':'')+'<p class="pr">'+m((l.price+l.extras.reduce((s,a)=>s+a.price,0))*l.qty)+'</p></div>').join('')+'<div class="row"><span>Subtotal</span><b>'+m(t.subtotal)+'</b></div><div class="row"><span>Entrega</span><b>'+(t.delivery?m(t.delivery):'Grátis')+'</b></div><div class="row"><span class="tot">Total</span><span class="tot">'+m(t.total)+'</span></div>':'<p class="mut">Sua sacola está vazia.</p>';$('#ck').style.display=S.bag.length?'block':'none';
document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const l=S.bag[+b.dataset.d];l.qty--;if(!l.qty)S.bag.splice(+b.dataset.d,1);sv();R()});document.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>{S.bag[+b.dataset.u].qty++;sv();R()});
const st=(o)=>'<div class="steps">'+D.steps.map((_,k)=>'<i class="'+(k<=o.s?'on':'')+'"></i>').join('')+'</div><b>'+e(D.steps[o.s])+'</b>';
$('#ordL').innerHTML=S.orders.length?S.orders.slice().reverse().map(o=>'<div class="card"><div class="row" style="border:0"><b>Pedido #'+o.n+'</b><span class="pr">'+m(o.total)+'</span></div>'+st(o)+'<p class="mut">'+e(o.pay)+' · '+new Date(o.at).toLocaleString('pt-BR')+'</p></div>').join(''):'<p class="mut">Você ainda não fez pedidos.</p>';
if(D.admin){const today=new Date().toDateString();const td=S.orders.filter(o=>new Date(o.at).toDateString()===today);$('#admK').innerHTML='<div class="card"><p class="mut">Pedidos hoje</p><b class="tot">'+td.length+'</b></div><div class="card"><p class="mut">Total do dia</p><b class="tot">'+m(td.reduce((s,o)=>s+o.total,0))+'</b></div>';$('#admL').innerHTML=S.orders.length?S.orders.slice().reverse().map(o=>'<div class="card"><b>#'+o.n+' · '+e(o.name)+'</b><p class="mut">'+o.items.map(l=>l.qty+'x '+e(l.name)+(l.extras.length?' (+'+l.extras.map(a=>e(a.name)).join(', ')+')':'')+(l.obs?' — '+e(l.obs):'')).join('<br>')+'</p><p class="mut">'+e(o.addr)+'</p>'+st(o)+(o.s<D.steps.length-1?'<button class="btn" style="margin-top:8px" data-adv="'+o.n+'">Avançar para: '+e(D.steps[o.s+1])+'</button>':'')+'</div>').join(''):'<p class="mut">Nenhum pedido recebido ainda.</p>';document.querySelectorAll('[data-adv]').forEach(b=>b.onclick=()=>{const o=S.orders.find(x=>x.n==b.dataset.adv);o.s++;sv();R()})}}
$('#mQm').onclick=()=>{const q=+$('#mQ').textContent;if(q>1){$('#mQ').textContent=q-1;upd()}};$('#mQp').onclick=()=>{$('#mQ').textContent=+$('#mQ').textContent+1;upd()};$('#mX').onclick=()=>$('#ov').classList.remove('on');
$('#mAdd').onclick=()=>{const it=D.items[cur];S.bag.push({name:it.name,price:it.price,qty:+$('#mQ').textContent,extras:ex(),obs:$('#mO').value.trim()});sv();$('#ov').classList.remove('on');R()};
$('#ck').onclick=()=>{$('#pay').innerHTML=D.pays.map(p=>'<option>'+e(p)+'</option>').join('');$('#ov2').classList.add('on');chg()};const chg=()=>$('#trocoW').style.display=$('#pay').value==='Dinheiro'?'block':'none';$('#pay').onchange=chg;$('#cX').onclick=()=>$('#ov2').classList.remove('on');
$('#cOk').onclick=()=>{const name=$('#cN').value.trim(),addr=$('#cE').value.trim();if(!name||!addr){$('#cErr').textContent='Informe nome e endereço.';return}const t=computeBag(lines(),D.fee,D.free);let pay=$('#pay').value;if(pay==='Dinheiro'&&$('#cT').value.trim())pay+=' (troco para '+$('#cT').value.trim()+')';S.orders.push({n:S.orders.length+1,name,addr,pay,items:S.bag,total:t.total,s:0,at:Date.now()});S.bag=[];sv();$('#ov2').classList.remove('on');$('#cErr').textContent='';tab('orders')};
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.t));menu();tab('menu');`;
  const body = `<div class="app" data-app="delivery"><header><b>${esc(bp.appName)}</b><small>${esc(bp.tagline ?? rules)}</small></header><main>
<section id="menu"><h2>Cardápio</h2>${rules ? `<p class="mut" style="margin-bottom:10px">🛵 ${esc(rules)}</p>` : ""}<div id="menuL"></div></section>
<section id="bag"><h2>Sacola</h2><div id="bagL"></div><button class="btn" id="ck" style="margin-top:14px">Finalizar pedido</button></section>
<section id="orders"><h2>Meus pedidos</h2><div id="ordL"></div></section>
${bp.hasAdmin ? `<section id="admin"><h2>Painel da cozinha</h2><div class="kpi" id="admK"></div><div id="admL"></div></section>` : ""}
</main><nav>${tabs.map(([id, ic, lb]) => `<button data-t="${id}"><span>${ic}</span>${lb}${id === "bag" ? '<i id="bc"></i>' : ""}</button>`).join("")}</nav></div>
<div class="ov" id="ov"><div class="sh"><div class="row" style="border:0"><h2 id="mT"></h2><button class="qty" id="mX" aria-label="Fechar" style="background:none;border:0;color:var(--fg);font-size:22px">✕</button></div><p class="mut" id="mD"></p><div id="mA"></div><h2 style="margin-top:12px">Observação</h2><textarea id="mO" rows="2" placeholder="Ex.: sem cebola"></textarea><div class="row qty" style="border:0"><span>Quantidade</span><span><button id="mQm">−</button> <b id="mQ">1</b> <button id="mQp">+</button></span></div><button class="btn" id="mAdd"></button></div></div>
<div class="ov" id="ov2"><div class="sh"><div class="row" style="border:0"><h2>Entrega e pagamento</h2><button id="cX" aria-label="Fechar" style="background:none;border:0;color:var(--fg);font-size:22px">✕</button></div><input id="cN" placeholder="Seu nome"><input id="cE" placeholder="Endereço completo"><select id="pay"></select><div id="trocoW"><input id="cT" placeholder="Troco para quanto? (opcional)"></div><p id="cErr" style="color:#dc2626;font-size:13px"></p><button class="btn" id="cOk">Confirmar pedido</button></div></div>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(bp.appName)}</title><meta name="description" content="${esc(bp.tagline ?? `Peça no ${bp.appName}`)}"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;700;800&display=swap"><style>${css}</style></head><body>${body}<script type="application/json" id="nx-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script><script>${js}</script></body></html>`;
}
