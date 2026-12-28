/**
 * Molde nativo de Agendamento & Serviços (barbearia, salão, clínica, estúdio, oficina...).
 * Puro: decide se o pedido é de agendamento, lê serviços/profissionais/horários (IA ou leitor nativo)
 * e compila o app mobile: Serviço → Profissional → Dia/Horário → Confirmação (WhatsApp).
 * Instruções do prompt ("Nome", "Preço", "Botão para agendar") nunca viram serviço.
 */
import { pickPricedLines } from "./apps";
import { pickAccentHex } from "./app-blueprint";

export type BookingService = { name: string; price: number | null; minutes: number; category: string | null };
export type BookingStaff = { name: string; role: string | null };
export type BookingSpec = { brand: string; tagline: string | null; services: BookingService[]; staff: BookingStaff[]; open: number; close: number; closed: number[]; wa: string; source: "ia" | "nativo" };

const NICHE = /\b(barbearias?|barbeiros?|sal[aã]o|cabeleireir\w*|manicure|pedicure|unhas|est[eé]tica|sobrancelhas?|c[ií]lios|depila\w*|spa|massag\w*|tatuag\w*|tattoo|cl[ií]nicas?|consult[oó]rios?|dentista|odonto\w*|psic[oó]log\w*|nutricion\w*|veterin\w*|banho\s+e\s+tosa|lava-?r[aá]pido|lava-?jato|est[uú]dio|personal|quadras?|aulas?\s+particulares|fot[oó]graf\w*)\b/i;
/** Palavras de especificação: descrevem a tela, nunca são serviço vendido. */
export const SPEC_WORDS = /^(nome|descri[cç][aã]o|pre[cç]o|valor|dura[cç][aã]o|dura[cç][aã]o estimada|foto|imagem|bot[aã]o|especialidade|biografia|bio|hor[aá]rios?|data|status|telefone|e-?mail|observa[cç][aã]o|categoria|avalia[cç][aã]o|perfil|lista|cat[aá]logo|tela|se[cç][aã]o|campo|aba|menu|painel|filtro|cards?)\b/i;

export function isBookingPrompt(prompt: string): boolean {
  // Negativas ("não incluir agendamento", "sem reserva") nunca contam como pedido de agenda.
  const p = String(prompt ?? "").replace(/\b(?:n[aã]o|sem|nada\s+de|nenhum[a]?)\b[^.\n]{0,40}?\b(?:agend\w*|reserv\w*|marcar\s+hor[aá]rio|hor[aá]rios?)\b/gi, " ");
  if (!/\b(aplicativo|app|mobile)\b/i.test(p) || /\bsaas\b/i.test(p.replace(/(qualidade|padr[aã]o|estilo|n[ií]vel)[^.\n]{0,40}?\bsaas\b/gi, ""))) return false;
  const q = p.split(/\n/).filter((l) => !/R\$\s?\d/.test(l)).join("\n").replace(/\b(?:agend\w*|reserv\w*|marcar\s+hor[aá]rio)\s+(?:pelo|via|no|por)\s+whats\w*/gi, " ").replace(/\bhor[aá]rios?\s*(?:de\s+funcionamento)?\s*:?\s*(?:das?\s+)?\d/gi, " ");
  return NICHE.test(p) && /\b(agend\w*|marcar\s+hor[aá]rio|reserv\w*|hor[aá]rios?\s+dispon[ií]ve\w*)\b/i.test(q);
}

const num = (s: string) => Number(s.replace(/R\$\s*/, "").replace(/\.(?=\d{3})/g, "").replace(",", "."));
const minutesOf = (s: string | null | undefined) => { const m = String(s ?? "").match(/(\d{1,3})\s*(?:min|minutos)\b/i); const h = String(s ?? "").match(/(\d)\s*h(?:ora)?s?\b/i); return m ? +m[1] : h ? +h[1] * 60 : 0; };
const clean = (s: string) => s.replace(/[*_#`"“”]/g, "").replace(/\s+/g, " ").trim();
const isSpec = (n: string) => SPEC_WORDS.test(clean(n)) || /\?|\bcom:?\s*$/i.test(n) || clean(n).split(" ").length > 8;

function brandOf(p: string): string {
  const q = p.match(/chamad[oa]\s+["“]([^"”]{2,40})["”]/i) ?? p.match(/["“]([A-ZÀ-Ú][^"”]{1,38})["”]/) ?? p.match(/chamad[oa]\s+([A-ZÀ-Ú][\wÀ-ú&'-]*(?:\s+(?:&\s+)?[A-ZÀ-Ú][\wÀ-ú&'-]*){0,3})/);
  if (q) return clean(q[1]);
  // Nome comercial composto ("Obsidian Tattoo Atelier") — nunca cortar na palavra do nicho.
  const STOP = /^(Crie|Criar|Quero|Faça|Faca|Fazer|Um|Uma|O|A|App|Aplicativo|Preciso|Desenvolva|Monte|Para|Com)$/;
  for (const m of p.matchAll(/\b([A-ZÀ-Ú][\wÀ-ú&'-]+(?:\s+(?:&\s+)?[A-ZÀ-Ú][\wÀ-ú&'-]+){1,3})/g)) {
    const w = m[1].split(/\s+/).filter((x) => !STOP.test(x));
    if (w.length >= 2) return clean(w.join(" "));
  }
  const n = p.match(NICHE)?.[1] ?? "Agenda";
  return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
}
function hoursOf(p: string): { open: number; close: number } {
  const m = p.match(/\b(?:das?|de)\s*(\d{1,2})\s*(?:h|:00|horas?)\s*(?:às|as|a|até|-)\s*(\d{1,2})\s*(?:h|:00|horas?)/i);
  const o = m ? +m[1] : 9, c = m ? +m[2] : 19;
  return o >= 0 && c <= 24 && c > o ? { open: o, close: c } : { open: 9, close: 19 };
}
function closedOf(p: string): number[] {
  const out: number[] = [];
  if (/fechad[oa]s?\s+(?:aos?\s+)?domingos?|domingos?\s*(?::|-)?\s*fechad/i.test(p) || !/domingo/i.test(p)) out.push(0);
  if (/fechad[oa]s?\s+(?:[àa]s?\s+)?segundas?|segunda\s*(?::|-)?\s*fechad/i.test(p)) out.push(1);
  return out;
}
function waOf(p: string): string {
  const m = p.match(/(?:whats\w*|telefone|contato)[^\d+]{0,20}(?:\+?55\s*)?\(?(\d{2})\)?\s*((?:9\s*)?\d{4,5})[-\s]?(\d{4})/i);
  return m ? `https://wa.me/55${m[1]}${m[2].replace(/\s/g, "")}${m[3]}` : "";
}
function staffOf(p: string): BookingStaff[] {
  const m = p.match(/(?:barbeiros?|profissionais|equipe|cabeleireir[oa]s?|especialistas?|atendentes?)\s*:\s*([^\n.]+)/i);
  if (!m) return [];
  return m[1].split(/,|;|\s+e\s+/).map((x) => { const [n, r] = x.split(/\s*[(–-]\s*/); return { name: clean(n).replace(/\)$/, ""), role: r ? clean(r).replace(/\)$/, "") : null }; })
    .filter((s) => s.name.length >= 2 && s.name.length <= 30 && /^[A-ZÀ-Ú]/.test(s.name) && !isSpec(s.name)).slice(0, 12);
}

/** Leitor nativo (sem IA): só linhas "Serviço - R$ 45 (40 min)". */
export function nativeBookingSpec(prompt: string): BookingSpec {
  const services = pickPricedLines(prompt).filter((x) => !isSpec(x.name)).map((x) => ({ name: x.name, price: x.price ? num(x.price) : null, minutes: minutesOf(x.description) || 30, category: x.category ?? null }));
  return { brand: brandOf(prompt), tagline: null, services, staff: staffOf(prompt), ...hoursOf(prompt), closed: closedOf(prompt), wa: waOf(prompt), source: "nativo" };
}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Valida a leitura da IA contra o prompt: nome precisa existir no texto, nada de especificação, preço só se escrito. */
export function normalizeBookingSpec(raw: unknown, prompt: string): BookingSpec {
  const base = nativeBookingSpec(prompt);
  const r = (raw ?? null) as { appName?: string; tagline?: string | null; services?: Array<{ name?: string; price?: number | null; minutes?: number | null; category?: string | null }>; staff?: Array<{ name?: string; role?: string | null }>; openHour?: number | null; closeHour?: number | null } | null;
  if (!r || !Array.isArray(r.services)) return base;
  const P = norm(prompt);
  const inP = (s: string) => s.length >= 2 && P.includes(norm(s));
  const prices = new Set((prompt.match(/R\$\s*\d[\d.]*(?:,\d{1,2})?/g) ?? []).map(num));
  const services = r.services.map((s) => ({ name: clean(String(s.name ?? "")), price: typeof s.price === "number" && prices.has(s.price) ? s.price : null, minutes: Math.min(480, Math.max(10, Math.round(Number(s.minutes) || 30))), category: s.category && inP(s.category) ? clean(s.category) : null }))
    .filter((s) => inP(s.name) && !isSpec(s.name));
  const staff = (r.staff ?? []).map((s) => ({ name: clean(String(s.name ?? "")), role: s.role ? clean(String(s.role)) : null })).filter((s) => inP(s.name) && !isSpec(s.name)).slice(0, 12);
  const o = Number(r.openHour), c = Number(r.closeHour);
  const hrs = Number.isInteger(o) && Number.isInteger(c) && o >= 0 && c <= 24 && c > o && /\d\s*h|\d:\d\d|horas/i.test(prompt) ? { open: o, close: c } : { open: base.open, close: base.close };
  const name = r.appName && inP(clean(r.appName)) ? clean(r.appName) : base.brand;
  const tag = r.tagline && inP(clean(r.tagline)) ? clean(r.tagline) : null;
  return { ...base, brand: name, tagline: tag, services: services.length >= base.services.length ? services : base.services, staff: staff.length ? staff : base.staff, ...hrs, source: services.length >= base.services.length ? "ia" : "nativo" };
}

/** Horários livres do dia: passo pela duração, sem passado e sem conflito com os já marcados. */
export function freeSlots(spec: Pick<BookingSpec, "open" | "close" | "closed">, day: Date, minutes: number, taken: Array<{ start: number; minutes: number }>, now = Date.now()): string[] {
  if (spec.closed.includes(day.getDay())) return [];
  const out: string[] = [];
  const step = 30, dur = Math.max(10, minutes);
  for (let t = spec.open * 60; t + dur <= spec.close * 60; t += step) {
    const d = new Date(day); d.setHours(Math.floor(t / 60), t % 60, 0, 0);
    const s = d.getTime();
    if (s <= now) continue;
    if (taken.some((x) => s < x.start + x.minutes * 60000 && x.start < s + dur * 60000)) continue;
    out.push(`${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`);
  }
  return out;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function renderBookingApp(spec: BookingSpec, opts: { prompt: string; hero?: string | null }): string {
  const ac = pickAccentHex(opts.prompt) ?? (/dourad|ouro|gold/i.test(opts.prompt) ? "#d4af37" : "#c8a24a");
  const light = /\b(fundo|tema)\s+(claro|branco)\b/i.test(opts.prompt);
  const data = JSON.stringify({ ...spec, freeSlotsSrc: freeSlots.toString() }).replace(/</g, "\\u003c");
  const css = `:root{--bg:${light ? "#f6f5f2" : "#0a0b0e"};--fg:${light ? "#16151a" : "#f3f1ec"};--card:${light ? "#fff" : "#12151c"};--card2:${light ? "#f0eee9" : "#1a1e27"};--bd:${light ? "#e5e2db" : "rgba(255,255,255,.07)"};--mu:${light ? "#6b6872" : "#9b98a3"};--ac:${ac}}*{box-sizing:border-box}body{margin:0;font-family:"Manrope",system-ui,sans-serif;background:var(--bg);color:var(--fg)}button{font:inherit;cursor:pointer;min-height:44px;border:0;border-radius:12px;padding:0 1rem;background:var(--ac);color:#111;font-weight:800}button.g{background:transparent;color:var(--fg);border:1px solid var(--bd)}main{max-width:520px;margin:0 auto;padding:1rem 1rem 6.5rem}h1{font-size:1.9rem;margin:.2rem 0;letter-spacing:-.02em}h2{font-size:1.15rem;margin:1.4rem 0 .6rem}.mu{color:var(--mu);font-size:.9rem}.hero{border-radius:20px;padding:1.4rem;background:linear-gradient(160deg,rgba(0,0,0,.15),rgba(0,0,0,.75)),var(--hero,linear-gradient(135deg,var(--card),var(--bg))) center/cover;color:#fff;min-height:200px;display:flex;flex-direction:column;justify-content:flex-end;gap:.4rem;border:1px solid var(--bd)}.hero .mu{color:rgba(255,255,255,.8)}.list{display:grid;gap:.6rem}.it{display:flex;justify-content:space-between;align-items:center;gap:.75rem;background:var(--card);border:1px solid var(--bd);border-radius:16px;padding:.9rem 1rem;width:100%;text-align:left;color:var(--fg);font-weight:600;min-height:64px}.it.on{border-color:var(--ac);box-shadow:0 0 0 2px var(--ac) inset}.it b{color:var(--ac);white-space:nowrap}.cat{font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:var(--mu);margin:.8rem 0 .2rem}.days{display:flex;gap:.5rem;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}.days button{flex:none;display:grid;min-width:58px;min-height:64px;place-items:center;background:var(--card);color:var(--fg);border:1px solid var(--bd);font-weight:700}.days button.on,.slots button.on{background:var(--ac);color:#111;border-color:var(--ac)}.days button:disabled{opacity:.35}.slots{display:grid;grid-template-columns:repeat(4,1fr);gap:.5rem}.slots button{background:var(--card);color:var(--fg);border:1px solid var(--bd);padding:0}.steps{display:flex;gap:.35rem;margin:.6rem 0 1rem}.steps i{flex:1;height:5px;border-radius:9px;background:var(--bd)}.steps i.on{background:var(--ac)}.sum{background:var(--card);border:1px solid var(--bd);border-radius:16px;padding:1rem;display:grid;gap:.4rem}.row{display:flex;justify-content:space-between;gap:1rem}input{width:100%;min-height:46px;border-radius:12px;border:1px solid var(--bd);background:var(--card);color:var(--fg);padding:0 .9rem;font:inherit;margin:.3rem 0}.nav{position:fixed;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(3,1fr);background:${light ? "rgba(255,255,255,.94)" : "rgba(12,12,14,.92)"};backdrop-filter:blur(14px);border-top:1px solid var(--bd);padding:.3rem .3rem calc(.3rem + env(safe-area-inset-bottom));z-index:9}.nav button{background:transparent;color:var(--mu);display:grid;justify-items:center;gap:2px;font-size:.7rem;min-height:54px;padding:0}.nav button[aria-current=true]{color:var(--ac)}.nav svg{width:22px;height:22px}.empty{padding:1.5rem;text-align:center;color:var(--mu);background:var(--card);border:1px dashed var(--bd);border-radius:16px}.ok{color:#22c55e}.err{color:#ef4444;font-size:.9rem;min-height:1.2em}.tag{font-size:.75rem;padding:.15rem .55rem;border-radius:99px;border:1px solid var(--bd);color:var(--mu)}.it{box-shadow:0 8px 24px -12px rgba(0,0,0,.45);transition:transform .12s,border-color .2s}button:active{transform:scale(.98)}.pill{display:inline-block;font-size:.72rem;font-weight:700;padding:.15rem .55rem;border-radius:99px;background:${light ? "rgba(0,0,0,.05)" : "rgba(255,255,255,.06)"};color:var(--mu);margin-top:.3rem}.chips{display:flex;gap:.5rem;overflow-x:auto;scrollbar-width:none;margin:.2rem 0 .7rem}.chips button{flex:none;min-height:38px;border-radius:99px;background:var(--card);color:var(--mu);border:1px solid var(--bd);font-weight:700;font-size:.85rem}.chips button.on{background:var(--ac);color:#111;border-color:var(--ac)}.pp{display:flex;align-items:center;gap:.75rem}.av{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--card2);color:var(--ac);font-weight:800;border:1px solid var(--bd)}.shb{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:20;border-radius:0;min-height:0;padding:0}.sh{position:fixed;left:0;right:0;bottom:0;z-index:21;max-width:520px;margin:0 auto;background:var(--card2);border:1px solid var(--bd);border-radius:24px 24px 0 0;padding:.6rem 1.2rem calc(1.4rem + env(safe-area-inset-bottom));display:grid;gap:.7rem;animation:up .22s ease-out}.sh .gr{width:44px;height:5px;border-radius:9px;background:var(--bd);margin:0 auto .3rem}@keyframes up{from{transform:translateY(100%)}to{transform:none}}`;
  const js = `(function(){var D=JSON.parse(document.getElementById("bk-data").textContent);var T={};try{T=JSON.parse((document.getElementById("bk-tpl")||{}).textContent||"{}")}catch(_){}function F(t,m,i){return t.replace(/\\{\\{(\\w+)\\}\\}/g,function(_,k){return e(m[k]==null?"":m[k])}).replace(/data-act="book"/g,i==null?'data-go="agendar"':'data-svc="'+i+'"').replace(/data-act="detail"/g,'data-det="'+i+'"')}function ini2(n){return String(n).split(/\\s+/).map(function(w){return w[0]}).join("").slice(0,2).toUpperCase()}var FS=new Function("return "+D.freeSlotsSrc)();var K="nx-bk-"+location.pathname;var S={det:null,cat:"",tab:"inicio",step:0,svc:null,pro:null,day:0,time:null,list:[]};try{S.list=JSON.parse(localStorage.getItem(K)||"[]")}catch(_){}function sv(){try{localStorage.setItem(K,JSON.stringify(S.list))}catch(_){}}function e(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}function brl(n){return n==null?"Consultar":n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}var W=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];function dayAt(i){var d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+i);return d}var IC={h:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/></svg>',c:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',l:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>'};
var MA=document.querySelector('meta[name="nx-app"]'),API=MA?MA.getAttribute("data-api")+"/api/public/app-bookings":"",RT=[];function pull(){if(!API)return;fetch(API+"?p="+MA.content).then(function(x){return x.json()}).then(function(j){if(j&&j.taken){RT=j.taken;r()}}).catch(function(){})}
function taken(){var L=S.list.filter(function(a){return!a.cx&&(!D.staff.length||a.pro===S.pro)}).map(function(a){return{start:a.at,minutes:a.min}});RT.forEach(function(b){if(!D.staff.length||S.pro==="*"||!b.pro||b.pro===S.pro)L.push({start:b.at,minutes:b.min})});return L}
function svcList(det){var cats=[],h="";D.services.forEach(function(s){if(s.category&&cats.indexOf(s.category)<0)cats.push(s.category)});var ch=cats.length>1?'<div class="chips"><button class="'+(!S.cat?"on":"")+'" data-cat="">Todos</button>'+cats.map(function(c){return'<button class="'+(S.cat===c?"on":"")+'" data-cat="'+e(c)+'">'+e(c)+"</button>"}).join("")+"</div>":"";D.services.forEach(function(s,i){if(S.cat&&s.category!==S.cat)return;if(det&&T.service){h+=F(T.service,{name:s.name,price:brl(s.price),minutes:s.minutes+" min",category:s.category||""},i);return}h+='<button class="it'+(S.svc===i?" on":"")+'" data-'+(det?"det":"svc")+'="'+i+'"><span>'+e(s.name)+'<br><span class="pill">'+s.minutes+' min</span>'+(s.category&&!S.cat&&cats.length>1?' <span class="pill">'+e(s.category)+"</span>":"")+'</span><b>'+brl(s.price)+"</b></button>"});return D.services.length?ch+'<div class="list">'+h+"</div>":'<div class="empty">Os serviços ainda não foram cadastrados. Envie no chat: “Corte - R$ 40 (30 min)”.</div>'}
function ini(n){return e(String(n).split(" ").map(function(w){return w.charAt(0)}).slice(0,2).join("").toUpperCase())}
function pro(p){return'<span class="pp"><span class="av">'+ini(p.name)+"</span><span>"+e(p.name)+(p.role?'<br><span class="pill">'+e(p.role)+"</span>":"")+"</span></span>"}
function SH(){if(S.det==null)return"";var s=D.services[S.det];if(!s)return"";return'<button class="shb" data-close="1" aria-label="Fechar"></button><div class="sh" role="dialog" aria-label="'+e(s.name)+'"><div class="gr"></div>'+(s.category?'<span class="pill">'+e(s.category)+"</span>":"")+'<h2 style="margin:0">'+e(s.name)+'</h2><div class="sum"><div class="row"><span>Duração</span><b>'+s.minutes+' min</b></div><div class="row"><span>Valor</span><b>'+brl(s.price)+"</b></div>"+(D.staff.length?'<div class="row"><span>Profissionais</span><b>'+D.staff.length+"</b></div>":"")+'</div><button data-svc="'+S.det+'" style="width:100%">Agendar este serviço</button><button class="g" data-close="1">Fechar</button></div>'}
function steps(n){var t=D.staff.length?4:3,h="";for(var i=0;i<t;i++)h+='<i class="'+(i<=n?"on":"")+'"></i>';return'<div class="steps">'+h+"</div>"}
function V(){if(S.tab==="inicio"&&T.hero)return'<section class="hero x-free"'+(D.hero?' style="--hero:url(&quot;'+e(D.hero)+'&quot;)"':"")+'>'+F(T.hero,{brand:D.brand,tagline:D.tagline||"",hours:"Aberto "+String(D.open).padStart(2,"0")+"h às "+String(D.close).padStart(2,"0")+"h"})+'</section><h2>Serviços</h2>'+svcList(1)+(D.staff.length?'<h2>Profissionais</h2><div class="list">'+D.staff.map(function(p){return T.staff?F(T.staff,{name:p.name,role:p.role||"",initials:ini2(p.name)}):'<div class="it">'+pro(p)+"</div>"}).join("")+"</div>":"");if(S.tab==="inicio")return'<section class="hero"'+(D.hero?' style="--hero:url(&quot;'+e(D.hero)+'&quot;)"':"")+'><span class="mu">Agendamento online</span><h1>'+e(D.brand)+"</h1>"+(D.tagline?'<p class="mu" style="margin:0">'+e(D.tagline)+"</p>":"")+'<p class="mu" style="margin:0">Aberto '+String(D.open).padStart(2,"0")+"h às "+String(D.close).padStart(2,"0")+'h</p><button data-go="agendar">Agendar horário</button></section><h2>Serviços</h2>'+svcList(1)+(D.staff.length?'<h2>Profissionais</h2><div class="list">'+D.staff.map(function(p){return'<div class="it">'+pro(p)+"</div>"}).join("")+"</div>":"");
if(S.tab==="meus"){var L=S.list.slice().sort(function(a,b){return a.at-b.at});return"<h1>Meus horários</h1>"+(L.length?'<div class="list">'+L.map(function(a){var d=new Date(a.at),past=a.at<Date.now();return'<div class="it"><span>'+e(a.svc)+'<br><span class="mu">'+W[d.getDay()]+" "+d.toLocaleDateString("pt-BR")+" · "+d.toTimeString().slice(0,5)+(a.pro?" · "+e(a.pro):"")+"</span></span>"+(a.cx?'<span class="tag">Cancelado</span>':past?'<span class="tag">Concluído</span>':'<button class="g" data-cx="'+a.id+'">Cancelar</button>')+"</div>"}).join("")+"</div>":'<div class="empty">Você ainda não tem horários marcados.</div><p><button data-go="agendar">Agendar agora</button></p>')}
var hasP=D.staff.length,st=S.step;if(st===0)return"<h1>Escolha o serviço</h1>"+steps(0)+svcList();
if(hasP&&st===1)return'<button class="g" data-back="1">← Voltar</button><h1>Com quem?</h1>'+steps(1)+'<div class="list"><button class="it'+(S.pro==="*"?" on":"")+'" data-pro="*"><span>Qualquer profissional</span></button>'+D.staff.map(function(p,i){return'<button class="it'+(S.pro===p.name?" on":"")+'" data-pro="'+i+'">'+pro(p)+"</button>"}).join("")+"</div>";
var s=D.services[S.svc];if(st===(hasP?2:1)){var dd="";for(var i=0;i<14;i++){var d=dayAt(i),cl=D.closed.indexOf(d.getDay())>-1;dd+='<button class="'+(S.day===i?"on":"")+'" data-day="'+i+'"'+(cl?" disabled":"")+'><small>'+(i===0?"Hoje":W[d.getDay()])+"</small>"+d.getDate()+"</button>"}var sl=FS(D,dayAt(S.day),s.minutes,taken(),Date.now());return'<button class="g" data-back="1">← Voltar</button><h1>Dia e horário</h1>'+steps(hasP?2:1)+'<div class="days">'+dd+'</div><h2>Horários livres</h2>'+(sl.length?'<div class="slots">'+sl.map(function(t){return'<button class="'+(S.time===t?"on":"")+'" data-time="'+t+'">'+t+"</button>"}).join("")+"</div>":'<div class="empty">Sem horários livres neste dia. Escolha outro.</div>')}
var d0=dayAt(S.day);return'<button class="g" data-back="1">← Voltar</button><h1>Confirmar</h1>'+steps(hasP?3:2)+'<div class="sum"><div class="row"><span>Serviço</span><b>'+e(s.name)+'</b></div>'+(hasP?'<div class="row"><span>Profissional</span><b>'+e(S.pro==="*"?"Qualquer um":S.pro)+"</b></div>":"")+'<div class="row"><span>Quando</span><b>'+W[d0.getDay()]+" "+d0.toLocaleDateString("pt-BR")+" · "+S.time+'</b></div><div class="row"><span>Duração</span><b>'+s.minutes+' min</b></div><div class="row"><span>Valor</span><b>'+brl(s.price)+'</b></div></div><form id="bk"><input name="n" placeholder="Seu nome" required minlength="2" autocomplete="name"><input name="t" placeholder="WhatsApp (11) 90000-0000" required inputmode="tel" minlength="10"><p class="err" id="bk-e"></p><button style="width:100%">Confirmar agendamento</button></form>'}
function r(){document.getElementById("bk-main").innerHTML=V();document.getElementById("bk-sheet").innerHTML=SH();var n=[["inicio","Início",IC.h],["agendar","Agendar",IC.c],["meus","Meus horários",IC.l]];document.getElementById("bk-nav").innerHTML=n.map(function(x){return'<button data-tab="'+x[0]+'" aria-current="'+(S.tab===x[0])+'">'+x[2]+"<span>"+x[1]+"</span></button>"}).join("")}
function go(t){S.tab=t;if(t==="agendar"&&S.svc==null)S.step=0;r();scrollTo(0,0)}
document.addEventListener("click",function(ev){var b=ev.target.closest("button");if(!b)return;var d=b.dataset,hasP=D.staff.length;if(d.close){S.det=null;return r()}if(d.det!=null){S.det=+d.det;return r()}if(d.cat!=null){S.cat=d.cat;return r()}S.det=null;if(d.tab)return go(d.tab);if(d.go)return go(d.go);if(d.svc!=null){S.svc=+d.svc;S.time=null;S.tab="agendar";S.step=1;if(!hasP)S.pro=null}else if(d.pro!=null){S.pro=d.pro==="*"?"*":D.staff[+d.pro].name;S.step=2;S.time=null}else if(d.day!=null){S.day=+d.day;S.time=null}else if(d.time){S.time=d.time;S.step=hasP?3:2}else if(d.back){S.step=Math.max(0,S.step-1)}else if(d.cx){S.list.forEach(function(a){if(a.id===d.cx)a.cx=true});sv()}else return;r();scrollTo(0,0)});
document.addEventListener("submit",function(ev){ev.preventDefault();var f=ev.target,n=f.elements.n.value.trim(),t=f.elements.t.value.replace(/\\D/g,"");if(n.length<2||t.length<10){document.getElementById("bk-e").textContent="Informe nome e WhatsApp válidos.";return}var s=D.services[S.svc],hm=S.time.split(":"),d=dayAt(S.day);d.setHours(+hm[0],+hm[1],0,0);var pro=S.pro==="*"?null:S.pro;if(FS(D,dayAt(S.day),s.minutes,taken(),Date.now()).indexOf(S.time)<0){document.getElementById("bk-e").textContent="Esse horário acabou de ser ocupado. Escolha outro.";S.step--;r();return}var a={id:String(Date.now()),svc:s.name,pro:pro,at:d.getTime(),min:s.minutes,name:n,tel:t};var fin=function(){S.list.push(a);sv();if(D.wa)window.open(D.wa+"?text="+encodeURIComponent("Olá! Quero confirmar: "+s.name+(pro?" com "+pro:"")+" em "+d.toLocaleDateString("pt-BR")+" às "+S.time+". Nome: "+n),"_blank","noopener,noreferrer");S.svc=null;S.pro=null;S.time=null;S.step=0;S.tab="meus";r();pull()};if(!API)return fin();var bt=f.querySelector("button");bt.disabled=true;fetch(API,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({p:MA.content,sv:s.name,pr:pro||"",at:a.at,min:s.minutes,n:n,t:t})}).then(function(x){if(x.status===409){bt.disabled=false;document.getElementById("bk-e").textContent="Esse horário acabou de ser ocupado. Escolha outro.";pull();return}if(!x.ok){bt.disabled=false;document.getElementById("bk-e").textContent="Não foi possível confirmar agora. Tente de novo.";return}fin()}).catch(function(){bt.disabled=false;document.getElementById("bk-e").textContent="Sem conexão. Tente de novo."})});r();pull()})();`;
  const desc = esc(spec.tagline || `Agende seu horário em ${spec.brand}`);
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(spec.brand)}</title><meta name="description" content="${desc}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(spec.brand)}"><meta property="og:description" content="${desc}"><meta name="twitter:card" content="summary"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;800&display=swap"><style>${css}</style></head><body data-app="booking"><main id="bk-main"></main><div id="bk-sheet"></div><nav id="bk-nav" class="nav" aria-label="Principal"></nav><script type="application/json" id="bk-data">${data.replace(/}$/, `,"hero":${JSON.stringify(opts.hero ?? null)}}`)}</script><script>${js}</script></body></html>`;
}
