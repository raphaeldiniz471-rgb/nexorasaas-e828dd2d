import { isRoutineAsk } from "./intent-judge";
/**
 * Compilador modular universal (puro): todo pedido de APLICATIVO que não seja loja, delivery,
 * mídia ou SaaS explícito vira app mobile interativo — nunca landing page.
 * Blocos: B1 saudação · B2 banner (foto IA) · B3 dias · B4 progresso · B5 cronograma ·
 * B6 checklist · B7 timer · B8 navegação inferior + gaveta de detalhes e onboarding.
 * Local-first (localStorage) + sincronização opcional na nuvem (nx_app_state, RLS por usuário).
 */
import { detectAppKind } from "./apps";
import { isBookingPrompt } from "./booking";
import { isApplicationPrompt } from "./app-blueprint";
import { onboardingFlow, askText, nextStep, buildPlan, checkNum, type OnbFlow } from "./onboarding";
import { visualDna, dnaCss, type VisualDna } from "./visual-dna";
import { hasSovereignTabs, entryGate } from "./prompt-tabs";

/** Intenção explícita de aplicativo, em qualquer nicho. */
export function isAppIntent(prompt: string): boolean {
  const p = String(prompt ?? "");
  if (/\b(aplicativos?|apps?|mobile|pwa)\b/i.test(p)) return true;
  // "sistema/plataforma" só vira app quando pede telas de uso (abas, agendar, pedidos, área do cliente) — site institucional continua site.
  return /\b(sistema|plataforma)\b/i.test(p) && /\b(abas?|telas?|agend\w*|pedidos?|[aá]rea do (?:cliente|aluno)|login|cadastr\w*|gerenci\w*|controle)\b/i.test(p) && !/\b(site|landing|p[aá]gina)\b/i.test(p);
}

const HARD_SAAS = /\b(saas|crm|erp|sistema\s+de\s+gest[aã]o|multi-?empresas?|multi-?tenant)\b/i;
const ROUTINE_ASK = { test: (p: string) => isRoutineAsk(p) };

/** Texto de intenção: linhas de catálogo (com preço) nunca decidem o tipo do app. */
export function intentText(p: string): string {
  return p.split(/\n/).filter((l) => !/R\$\s?\d/.test(l)).join("\n");
}

/** App de uso do usuário final que nenhum molde dedicado cobre → compilador modular. */
export function isModularAppPrompt(prompt: string): boolean {
  const p = String(prompt ?? "");
  if (!isAppIntent(p) || hasSovereignTabs(p) || isApplicationPrompt(p) || isBookingPrompt(p)) return false;
  const k = detectAppKind(p);
  // Molde de rotina só quando o prompt pede rotina/hábitos/treino/checklist — nunca como pega-tudo.
  if (k === null) return ROUTINE_ASK.test(intentText(p));
  // "painel do admin"/"assinaturas" num app de aluno/cliente não rebaixa para SaaS.
  return k === "saas" && !HARD_SAAS.test(p);
}

/** Tipo visual de cada função: decide o componente (sessão, régua, copos, doses, diário, meta ou tarefa). */
export type WidgetKind = "session" | "scale" | "water" | "dose" | "journal" | "goal" | "task";
export type ModularFeature = { name: string; detail: string; k?: WidgetKind };
export type ModularSpec = { brand: string; lead: string; theme: string; color: string; timer: number; features: ModularFeature[]; flow: OnbFlow | null; dna?: VisualDna };

export function widgetKind(name: string): WidgetKind {
  const n = String(name ?? "").toLowerCase();
  if (/hidrat|[aá]gua|copos?\b/.test(n)) return "water";
  if (/^di[aá]rio\b/.test(n)) return "journal";
  if (/\bdor\b|escala|humor|energia|sono|n[ií]vel|esfor[cç]o|\b0\s*a\s*10\b|de\s+1\s*a\s*10/.test(n)) return "scale";
  if (/medica|rem[eé]dio|suplement|dose|vitamina/.test(n)) return "dose";
  if (/di[aá]rio|registro|anota|sintoma|journal/.test(n)) return "journal";
  if (/\bmetas?\b|evolu|acompanha|progresso|objetivo/.test(n)) return "goal";
  if (/treino|exerc|fisio|sess[aã]o|aula|estud|rotina|alongamento|medita|ficha|s[eé]rie|cronograma|plano/.test(n)) return "session";
  return "task";
}

const STOP = /^(e|com|para|de|do|da|que|um|uma|o|a|os|as|app|aplicativo)$/i;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Leitura integral: bullets, linhas e listas "deve ter X, Y e Z" até a última palavra. */
export function extractFeatures(prompt: string): ModularFeature[] {
  const p = String(prompt ?? "");
  const out: ModularFeature[] = []; const seen = new Set<string>();
  const push = (raw: string) => {
    let t = raw.replace(/^[\s\-–•*\d.)]+/, "").replace(/[.;:!]+$/, "").trim();
    // "Rotina da manhã (limpeza, sérum)" → nome + passos do parêntese.
    const par = t.match(/^([^()]+?)\s*\(([^()]+)\)\s*$/);
    if (par) t = `${par[1]}: ${par[2]}`;
    const [n, ...rest] = t.split(/\s*[:\-–]\s+/);
    const name = n.replace(/^(um|uma|o|a|os|as)\s+/i, "").replace(/\s+com\s+(?:os|as)\s+(?:exerc[ií]cios|passos|etapas)$/i, "").replace(/[()]/g, "").trim();
    if (name.length < 3 || name.length > 60 || STOP.test(name) || /R\$|\bchamad[oa]\b|https?:/i.test(name)) return;
    const k = name.toLowerCase(); if (seen.has(k)) return; seen.add(k);
    out.push({ name: cap(name), detail: rest.join(" — ").trim(), k: widgetKind(name) });
  };
  // Divide por vírgula/"e" só fora de parênteses.
  const splitTop = (s: string) => { const r: string[] = []; let d = 0, cur = "";
    for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === "(") d++; else if (c === ")") d = Math.max(0, d - 1);
      const rest = s.slice(i); const m = d === 0 && (c === "," ? [","] : /^\s+e\s+(?=[a-zà-ú])/i.exec(rest));
      if (m) { r.push(cur); cur = ""; i += m[0].length - 1; continue; } cur += c; }
    r.push(cur); return r; };
  for (const line of p.split(/\n/)) if (/^\s*([-–•*]|\d+[.)])\s+\S/.test(line)) push(line);
  // Funções declaradas ("deve ter X, Y e Z") têm prioridade; "com/focado em" só sem elas.
  const strong = /\b(?:deve\s+ter|tenha|ter[aá]|incluindo|inclua|precisa\s+de|fun[cç][oõ]es?)\s*:?\s+([^.\n]{6,400})/gi;
  const weak = /\b(?:com|focado\s+(?:em|n[ao]s?))\s+([^.\n]{6,260})/gi;
  const split = (m: RegExpMatchArray) => (m[1].includes(";") ? m[1].split(/\s*;\s*/).flatMap((seg) => (/^[^:,()]{3,80}:\s+\S/.test(seg) ? [seg] : splitTop(seg))) : splitTop(m[1].replace(/^[^:,()]{1,30}:\s+/, ""))).map((x) => x.trim().replace(/^(n[ao]s?|em|d[ao]s?)\s+/i, "")).forEach(push);
  const n0 = out.length;
  for (const m of p.matchAll(strong)) split(m);
  if (out.length === n0) for (const m of p.matchAll(weak)) split(m);
  // Frases soltas: "Treino de peito: supino, crucifixo." vira sessão; "Dor, hidratação e metas." vira itens.
  if (!out.length) for (const s of p.split(/(?<=[.!?])\s+|\n+/).slice(1)) {
    const x = s.trim().replace(/[.!?]+$/, ""); if (!x || /^(crie|fa[cç]a|quero|o app|use|cor|paleta)\b/i.test(x)) continue;
    if (/^[^:,]{3,40}:\s+\S/.test(x)) push(x); else if (/,|\s+e\s+/.test(x)) splitTop(x).map((y) => y.trim()).forEach(push);
  }
  return out.slice(0, 12);
}

const COLORS: Array<[RegExp, string]> = [[/\bvermelh/i, "#e5484d"], [/\blaranja/i, "#f76b15"], [/\bamarel|dourad|ouro/i, "#e2a336"], [/\bverde/i, "#30a46c"], [/\bazul/i, "#3e63dd"], [/\broxo|violeta|lil[aá]s/i, "#8e4ec6"], [/\brosa|ros[eé]/i, "#d6409f"], [/\bturquesa|ciano/i, "#12a594"], [/\bmarrom|caf[eé]/i, "#a07553"]];
export function accentFor(prompt: string): string {
  return COLORS.find(([r]) => r.test(prompt))?.[1] ?? "#30a46c";
}

export function timerFor(prompt: string): number {
  if (/\b(estud|concurso|enem|vestibular|foco|pomodoro|leitura)/i.test(prompt)) return 1500;
  if (/\b(m[aá]scara|skincare|pele)/i.test(prompt)) return 600;
  if (/\b(medita|respira)/i.test(prompt)) return 300;
  return 60;
}

export function buildModularSpec(prompt: string, brand: string, lead: string): ModularSpec {
  const theme = /\b(tema\s+claro|fundo\s+(branco|claro)|clean|minimalista\s+claro)\b/i.test(prompt) ? "light" : "dark";
  const dna = visualDna(brand, prompt);
  const named = COLORS.some(([r]) => r.test(prompt));
  return { brand, lead, theme, dna, color: named ? accentFor(prompt) : `oklch(0.6 0.15 ${dna.hue})`, timer: timerFor(prompt), features: extractFeatures(prompt), flow: onboardingFlow(prompt) };
}

const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const CSS = `*{box-sizing:border-box}body{margin:0;font-family:Manrope,system-ui,sans-serif;background:var(--bg);color:var(--fg);-webkit-tap-highlight-color:transparent}
.m-app{max-width:480px;margin:0 auto;min-height:100vh;padding:16px 16px 96px}
.m-top{display:flex;align-items:center;justify-content:space-between;gap:12px}.m-top h1{font-size:20px;margin:0}.m-top p{margin:2px 0 0;color:var(--mu);font-size:13px}
.m-av{width:42px;height:42px;border-radius:50%;background:var(--ac);color:#fff;display:grid;place-items:center;font-weight:800}
.m-hero{position:relative;margin:16px 0;border-radius:20px;overflow:hidden;aspect-ratio:16/9;background:linear-gradient(135deg,var(--ac),var(--card));box-shadow:0 10px 30px rgba(0,0,0,.18)}
.m-hero img{width:100%;height:100%;object-fit:cover;display:block}.m-hero div{position:absolute;inset:auto 0 0 0;padding:14px;background:linear-gradient(transparent,rgba(0,0,0,.7));color:#fff}.m-hero strong{font-size:17px;display:block}.m-hero span{font-size:13px;opacity:.9}
.m-days{display:flex;gap:8px;overflow-x:auto;padding:4px 0;scrollbar-width:none}.m-days button{flex:0 0 auto;min-width:52px;padding:10px 0;border-radius:14px;border:1px solid var(--bd);background:var(--card);color:var(--fg);font:inherit;font-weight:700}
.m-days button[aria-pressed=true]{background:var(--ac);border-color:var(--ac);color:#fff}
.m-row{display:flex;gap:12px;align-items:center;margin:14px 0}.m-ring{width:86px;height:86px;flex:0 0 auto}.m-ring text{fill:var(--fg);font-weight:800;font-size:20px}
.m-card{background:var(--card);border:1px solid var(--bd);border-radius:18px;padding:14px;margin:10px 0}.m-mu{color:var(--mu);font-size:13px}
.m-task{display:flex;align-items:center;gap:12px;width:100%;text-align:left;font:inherit;color:inherit;background:var(--card);border:1px solid var(--bd);border-radius:16px;padding:12px;margin:8px 0;transition:transform .15s}
.m-task:active{transform:scale(.97)}.m-ck{width:26px;height:26px;border-radius:8px;border:2px solid var(--ac);display:grid;place-items:center;flex:0 0 auto;color:#fff}.m-task.done .m-ck{background:var(--ac)}.m-task.done .m-tt{text-decoration:line-through;opacity:.6}
.m-tt{flex:1}.m-info{border:0;background:none;color:var(--mu);font:inherit;font-size:18px;padding:4px 8px}
.m-timer{display:flex;align-items:center;justify-content:space-between;gap:10px}.m-timer b{font-size:28px;font-variant-numeric:tabular-nums}
.m-btn{border:0;border-radius:12px;padding:11px 14px;font:inherit;font-weight:800;background:var(--ac);color:#fff}.m-btn.gh{background:transparent;border:1px solid var(--bd);color:var(--fg)}
.m-nav{position:fixed;left:0;right:0;bottom:0;display:flex;justify-content:space-around;background:var(--card);border-top:1px solid var(--bd);padding:8px 4px calc(8px + env(safe-area-inset-bottom))}
.m-nav button{border:0;background:none;color:var(--mu);font:inherit;font-size:11px;font-weight:700;display:grid;justify-items:center;align-content:center;gap:2px;min-width:64px;min-height:48px;border-radius:14px;transition:background .2s,color .2s}.m-nav button span{font-size:20px}.m-nav button[aria-current=page]{color:var(--ac);background:color-mix(in oklab,var(--ac) 14%,transparent)}.m-nav{z-index:40}.m-app{padding-bottom:calc(88px + env(safe-area-inset-bottom))}
.m-sheet-bg{position:fixed;inset:0;background:rgba(0,0,0,.45);opacity:0;pointer-events:none;transition:opacity .2s;z-index:50}.m-sheet-bg.on{opacity:1;pointer-events:auto}
.m-sheet{position:fixed;left:0;right:0;bottom:0;max-width:480px;margin:0 auto;background:var(--card);border-radius:22px 22px 0 0;padding:10px 18px 28px;transform:translateY(100%);transition:transform .25s;z-index:51}.m-sheet.on{transform:translateY(0)}.m-grab{width:44px;height:5px;border-radius:3px;background:var(--bd);margin:0 auto 12px}
.m-onb{position:fixed;inset:0;z-index:60;background:var(--bg);display:flex;flex-direction:column;padding:20px;max-width:480px;margin:0 auto}.m-bar{height:5px;border-radius:3px;background:var(--bd);overflow:hidden}.m-bar i{display:block;height:100%;background:var(--ac);transition:width .3s}
.m-onb h2{font-size:24px;margin:28px 0 18px}.m-opt{display:block;width:100%;text-align:left;font:inherit;font-weight:700;padding:16px;margin:8px 0;border-radius:16px;border:1px solid var(--bd);background:var(--card);color:var(--fg)}
.m-in{width:100%;padding:14px;border-radius:14px;border:1px solid var(--bd);background:var(--card);color:var(--fg);font:inherit;font-size:16px}
.m-spin{width:48px;height:48px;border-radius:50%;border:4px solid var(--bd);border-top-color:var(--ac);animation:sp 1s linear infinite;margin:40px auto 16px}@keyframes sp{to{transform:rotate(360deg)}}
.m-ses{background:linear-gradient(135deg,color-mix(in srgb,var(--ac) 28%,var(--card)),var(--card));padding:18px}.m-ses strong{display:block;font-size:19px;margin:4px 0}.m-ses .m-btn{width:100%;margin-top:6px}
.m-wat{display:flex;align-items:center;justify-content:space-between;gap:12px}.m-wat>div{flex:1}.m-wat .m-ring{width:64px;height:64px}.m-tap{width:100%;font:inherit;color:inherit}
.m-scale{display:grid;grid-template-columns:repeat(11,1fr);gap:3px;margin-top:10px}.m-sc{border:0;border-radius:8px;padding:9px 0;font:inherit;font-size:12px;font-weight:800;color:#fff;background:hsl(var(--h) 55% 40%);opacity:.55}.m-sc[aria-pressed=true]{opacity:1;outline:2px solid var(--fg)}
.m-back{border:0;background:none;color:var(--ac);font:inherit;font-weight:800;padding:6px 0}.m-steps{padding-left:20px;line-height:1.9}.m-subv{animation:m-in .22s ease-out}@keyframes m-in{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}.m-hist{border:0;background:none;color:var(--ac);font:inherit;font-size:13px;font-weight:700;padding:4px 0}
.m-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 45%,var(--bg));pointer-events:none}.m-hero div{z-index:1}
.m-h2{font-size:16px;margin:16px 0 4px}
[data-topology=bento] .m-list{display:grid;grid-template-columns:1fr 1fr;gap:10px}[data-topology=bento] .m-list>*{margin:0;min-width:0}[data-topology=bento] .m-list>:first-child,[data-topology=bento] .m-list>.m-wat,[data-topology=bento] .m-list>*:has(textarea){grid-column:1/-1}[data-topology=bento] .m-hero{aspect-ratio:21/9}
[data-topology=timeline] .m-list{position:relative;padding-left:18px;border-left:2px solid var(--ac)}[data-topology=timeline] .m-list>*{position:relative}[data-topology=timeline] .m-list>*::before{content:"";position:absolute;left:-25px;top:18px;width:10px;height:10px;border-radius:50%;background:var(--ac)}
[data-topology=focus-runner] .m-list>:first-child{border:2px solid var(--ac)}[data-topology=focus-runner] .m-hero{aspect-ratio:3/1}
.m-chart{display:flex;align-items:flex-end;gap:6px;height:110px}.m-chart i{flex:1;background:var(--ac);border-radius:6px 6px 2px 2px;min-height:4px;opacity:.85}
.m-shd{margin:6px 0 14px}.m-shd h1{font-size:26px;line-height:1.15;margin:4px 0 6px;letter-spacing:-.02em}.m-kick{font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--ac)}
.m-meta{display:flex;flex-wrap:wrap;gap:6px}.m-meta span,.m-chip{border:1px solid var(--bd);border-radius:999px;padding:6px 12px;font:inherit;font-size:12px;font-weight:700;background:var(--card);color:var(--fg);min-height:32px}.m-chip.on,.m-chip[aria-pressed=true]{background:color-mix(in oklab,var(--ac) 20%,var(--card));border-color:var(--ac)}
.m-tags{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}.m-now{padding:20px;background:linear-gradient(135deg,color-mix(in srgb,var(--ac) 32%,var(--card)),var(--card));border:1px solid color-mix(in oklab,var(--ac) 40%,transparent)}.m-now strong{display:block;font-size:24px;margin-top:6px;line-height:1.2}
.m-cta{width:100%;margin-top:12px;min-height:52px;font-size:16px;box-shadow:0 8px 24px color-mix(in oklab,var(--ac) 35%,transparent)}.m-cta:active,.m-btn:active{transform:scale(.97)}
.m-tl{display:grid;gap:8px}.m-step{display:flex;gap:12px;align-items:center;padding:12px;border-radius:14px;background:var(--card);border:1px solid var(--bd)}.m-step.ok{opacity:.55}.m-step.cur{border-color:var(--ac)}.m-dot{flex:0 0 30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:800;background:var(--bd)}.m-step.cur .m-dot,.m-step.ok .m-dot{background:var(--ac);color:#fff}
.m-kpis{display:grid;grid-template-columns:1fr 1fr;gap:10px}.m-kpis b{display:block;font-size:26px;margin-top:4px}.m-chart2 div{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end}.m-chart2 i{width:100%;flex:none}.m-chart2 span{font-size:11px;color:var(--mu)}.m-today{border-color:var(--ac)}
.m-jcard{padding:6px 14px 10px}.m-jn{width:100%;border:0;background:none;color:var(--fg);font:inherit;font-size:17px;line-height:1.6;resize:vertical;outline:none}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}`;

/** Runtime do app (ES5 puro, sem crases). */
const RUNTIME = `(function(){var D=JSON.parse(document.getElementById("m-data").textContent);var F=D.flow;var K="nx-mod-"+(D.cloud?D.cloud.app:location.pathname);
var e=function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return"&#"+c.charCodeAt(0)+";"})};
var S={a:{},done:{},hist:{},log:{},sub:null,tab:"home",day:(new Date().getDay()+6)%7};try{Object.assign(S,JSON.parse(localStorage.getItem(K)||"{}"))}catch(_){}
var C=null,T=0,TM={left:D.timer,run:0,h:0};var DN=["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"];
function save(){try{localStorage.setItem(K,JSON.stringify({a:S.a,done:S.done,hist:S.hist,log:S.log,day:S.day}))}catch(_){}if(C&&C.u){clearTimeout(T);T=setTimeout(function(){C.sb.from("nx_app_state").upsert({app_id:D.cloud.app,user_id:C.u,state:{mod:{a:S.a,done:S.done,hist:S.hist,log:S.log}},updated_at:new Date().toISOString()}).then(function(x){if(x.error)console.warn(x.error.message)})},500)}}
function nome(){return String(S.a.name||"").trim().split(/\\s+/)[0]}
function plan(){if(F&&S.a.__done&&D.niche){try{return buildPlan(D.niche,S.a)}catch(_){}}return null}
function tasks(d){var p=plan(),L=[];if(p){var dayItems=p.items.filter(function(x){return/^Dia \\d/.test(x)});if(dayItems.length){var it=dayItems[d];L.push(it?{n:it.replace(/^Dia \\d+:\\s*/,""),d:p.note}:{n:"Descanso e recuperação",d:"Dia livre para o corpo se recuperar."})}else p.items.forEach(function(x){L.push({n:x,d:p.note})})}
D.features.forEach(function(f,i){if(!p||i<4)L.push({n:f.name,d:f.detail||("Parte do seu dia no "+D.brand+"."),k:f.k||"task"})});if(!L.length)L.push({n:"Definir a meta de hoje",d:"Toque para marcar quando concluir."},{n:"Registrar o progresso",d:"Anote como foi o dia."});return L}
function key(d,i){return d+":"+i}
function pct(d){var L=tasks(d),n=0;L.forEach(function(_,i){if(S.done[key(d,i)])n++});return L.length?Math.round(n/L.length*100):0}
function ring(v){var r=36,c=2*Math.PI*r;return'<svg class="m-ring" viewBox="0 0 86 86" role="img" aria-label="'+v+'% concluído"><circle cx="43" cy="43" r="'+r+'" fill="none" stroke="var(--bd)" stroke-width="8"/><circle cx="43" cy="43" r="'+r+'" fill="none" stroke="var(--ac)" stroke-width="8" stroke-linecap="round" stroke-dasharray="'+c+'" stroke-dashoffset="'+(c*(1-v/100))+'" transform="rotate(-90 43 43)"/><text x="43" y="50" text-anchor="middle">'+v+'%</text></svg>'}
function fmt(s){var m=Math.floor(s/60),x=s%60;return(m<10?"0":"")+m+":"+(x<10?"0":"")+x}
function hello(){var h=new Date().getHours();return(h<12?"Bom dia":h<18?"Boa tarde":"Boa noite")+(nome()?", "+nome():"")}
function lg(d,i){return S.log[key(d,i)]}
function row(t,i,d){var k=key(d,i),ok=!!S.done[k];return'<div class="m-task'+(ok?" done":"")+'"><button class="m-ck" data-ck="'+i+'" aria-label="'+(ok?"Desmarcar":"Concluir")+' '+e(t.n)+'">'+(ok?"✓":"")+'</button><span class="m-tt">'+e(t.n)+'</span><button class="m-info" data-info="'+i+'" aria-label="Detalhes de '+e(t.n)+'">›</button></div>'}
var CT=null;try{CT=JSON.parse(document.getElementById("nx-cards").textContent)}catch(_){}
function wid(t,i,d){var k=t.k||"task",x=CT&&CT[k];if(typeof x!=="string"||!x)return wid0(t,i,d);var ok=!!S.done[key(d,i)],v=lg(d,i),sc="",gs=0;if(k==="scale")for(var n=0;n<=10;n++)sc+='<button class="m-sc" data-sc="'+i+':'+n+'" aria-pressed="'+(v===n)+'" style="--h:'+(120-n*12)+'">'+n+'</button>';if(k==="goal")for(var j=0;j<7;j++)gs+=pct(j);var ml=k==="water"?(v||0):0;
var M={name:e(t.n),detail:e(t.d),status:ok?"Concluído ✓":k==="session"?"Sessão do dia":k==="dose"?"Pendente":k==="journal"?(v?e(String(v).slice(0,60)):"Toque para escrever"):"Para hoje",value:k==="scale"?(v!=null?v+"/10":"—"):k==="water"?ml+" / 2000 ml":k==="goal"?Math.round(gs/7)+"%":"",check:ok?"Desfazer":"Confirmar",done:ok?"is-done":"",scale:sc,bar:'<div class="m-bar"><i style="width:'+Math.min(100,ml/20)+'%"></i></div>',ring:ring(k==="goal"?Math.round(gs/7):ok?100:0)};
var h=x;for(var q in M)h=h.split("{{"+q+"}}").join(M[q]);return h.split('data-act="open"').join('data-sub="'+i+'"').split('data-act="check"').join('data-ck="'+i+'"').split('data-act="water"').join('data-wa="'+i+'" aria-label="Adicionar 250 ml"')}
function wid0(t,i,d){var ok=!!S.done[key(d,i)],v=lg(d,i);
if(t.k==="session")return'<section class="m-card m-ses"><div class="m-mu">'+(ok?"Sessão concluída ✓":"Sessão do dia")+'</div><strong>'+e(t.n)+'</strong><p class="m-mu">'+e(t.d)+'</p><button class="m-btn" data-sub="'+i+'">'+(ok?"Rever sessão":"Iniciar sessão ▶")+'</button></section>';
if(t.k==="scale"){var b="";for(var n=0;n<=10;n++)b+='<button class="m-sc" data-sc="'+i+':'+n+'" aria-pressed="'+(v===n)+'" style="--h:'+(120-n*12)+'">'+n+'</button>';return'<section class="m-card"><strong>'+e(t.n)+'</strong><div class="m-mu">'+(v!=null?"Registrado hoje: "+v+"/10":"Toque de 0 a 10")+'</div><div class="m-scale">'+b+'</div><button class="m-hist" data-sub="'+i+'">Ver histórico ›</button></section>'}
if(t.k==="water"){var ml=v||0;return'<section class="m-card m-wat"><div><strong>'+e(t.n)+'</strong><div class="m-mu">'+ml+' / 2000 ml</div><div class="m-bar" style="margin-top:8px"><i style="width:'+Math.min(100,ml/20)+'%"></i></div><button class="m-hist" data-sub="'+i+'">Ver histórico ›</button></div><button class="m-btn" data-wa="'+i+'" aria-label="Adicionar 250 ml">+250 ml</button></section>'}
if(t.k==="dose")return'<section class="m-card m-wat"><div><strong>'+e(t.n)+'</strong><div class="m-mu">'+(ok?"Tomado hoje ✓":"Pendente")+'</div><button class="m-hist" data-sub="'+i+'">Ver histórico ›</button></div><button class="m-btn'+(ok?" gh":"")+'" data-ck="'+i+'">'+(ok?"Desfazer":"Confirmar")+'</button></section>';
if(t.k==="journal")return'<button class="m-card m-wat m-tap" data-sub="'+i+'"><div style="text-align:left"><strong>'+e(t.n)+'</strong><div class="m-mu">'+(v?e(String(v).slice(0,60)):"Toque para escrever")+'</div></div><span aria-hidden="true">›</span></button>';
if(t.k==="goal"){var s=0;for(var j=0;j<7;j++)s+=pct(j);return'<section class="m-card m-wat"><div><strong>'+e(t.n)+'</strong><div class="m-mu">Média da semana</div><button class="m-hist" data-sub="'+i+'">Ver histórico ›</button></div>'+ring(Math.round(s/7))+'</section>'}
return row(t,i,d)}
var KL={session:"Sessão guiada",scale:"Registro diário",water:"Hidratação",dose:"Controle de doses",journal:"Diário",goal:"Evolução",task:"Tarefa do dia"};
function shead(t,ex){return'<div class="m-subv"><button class="m-back" data-back="1">‹ Voltar</button><header class="m-shd"><span class="m-kick">'+e(KL[t.k||"task"])+' · '+DN[S.day]+'</span><h1>'+e(t.n)+'</h1>'+(ex||"")+'</header>'}
function chips(x){var m=String(x).match(/\\(([^)]+)\\)/),nm=String(x).replace(/\\s*\\([^)]*\\)/,"");return{n:nm,c:m?m[1].split(/\\s*[·|/]\\s*|\\s+x\\s+/):[]}}
function sub(){var d=S.day,i=S.sub,t=tasks(d)[i];if(!t){S.sub=null;return home()}var k=key(d,i),done=!!S.done[k];
if(t.k==="journal"){var J=S.log[k+":t"]||"",TG=["😌 Calmo","💪 Disposto","😴 Cansado","😣 Dor","🎯 Focado"],ent=DN.map(function(n,j){return{n:n,v:lg(j,i)}}).filter(function(x){return x.v});return shead(t,'<p class="m-mu">Escreva com calma. Só você vê.</p>')+'<div class="m-tags">'+TG.map(function(g){return'<button class="m-chip" data-tg="'+i+'|'+e(g)+'" aria-pressed="'+(J===g)+'">'+e(g)+'</button>'}).join("")+'</div><div class="m-card m-jcard"><textarea class="m-jn" id="m-jn" rows="8" placeholder="Como foi hoje?">'+e(lg(d,i)||"")+'</textarea><div class="m-mu" style="text-align:right">'+String(lg(d,i)||"").length+' caracteres</div></div><button class="m-btn m-cta" data-js="'+i+'">Salvar entrada</button>'+(ent.length?'<h2 class="m-h2">Entradas da semana</h2><div class="m-tl">'+ent.map(function(x){return'<div class="m-card"><span class="m-kick">'+x.n+'</span><p style="margin:4px 0 0">'+e(String(x.v).slice(0,140))+'</p></div>'}).join("")+'</div>':"")+'</div>'}
if(t.k==="scale"||t.k==="water"||t.k==="dose"||t.k==="goal"){var vals=DN.map(function(_,j){var x=lg(j,i),ok=!!S.done[key(j,i)];return t.k==="scale"?(x!=null?x:null):t.k==="water"?(x||0):t.k==="goal"?pct(j):(ok?1:0)}),mxv=t.k==="scale"?10:t.k==="water"?2000:t.k==="goal"?100:1,nums=vals.filter(function(x){return x!=null}),avg=nums.length?Math.round(nums.reduce(function(a,b){return a+b},0)/nums.length*10)/10:0,best=nums.length?Math.max.apply(null,nums):0,un=t.k==="scale"?"/10":t.k==="water"?" ml":t.k==="goal"?"%":"";
var kp=t.k==="dose"?[["Doses tomadas",vals.filter(Boolean).length+"/7"],["Adesão",Math.round(vals.filter(Boolean).length/7*100)+"%"]]:[["Média",avg+un],["Maior",best+un]];
return shead(t,'<p class="m-mu">Seus últimos 7 dias</p>')+'<div class="m-kpis">'+kp.map(function(p){return'<div class="m-card"><span class="m-kick">'+p[0]+'</span><b>'+p[1]+'</b></div>'}).join("")+'</div><div class="m-card"><div class="m-chart m-chart2">'+vals.map(function(v,j){var h=v==null?0:v/mxv*100,c=t.k==="scale"&&v!=null?"hsl("+(120-v*12)+" 55% 45%)":"var(--ac)";return'<div><i style="height:'+Math.max(4,Math.min(100,h))+'%;background:'+c+(j===d?";outline:2px solid var(--fg)":"")+'"></i><span>'+DN[j].charAt(0)+'</span></div>'}).join("")+'</div></div>'+DN.map(function(n,j){var v=vals[j];return'<div class="m-task'+(j===d?" m-today":"")+'"><span class="m-tt"><strong>'+n+'</strong>'+(j===d?' <span class="m-kick">hoje</span>':"")+'</span><b>'+(t.k==="dose"?(v?"Tomado ✓":"—"):v==null?"—":v+un)+'</b></div>'}).join("")+'</div>'}
var st=String(t.d||"").split(/\\s*[,;—]\\s*|\\s+e\\s+(?=[A-ZÀ-Ú])/).filter(function(x){return x.length>2});
if(st.length>1){var p=Math.min(st.length-1,S.log[k+":s"]||0),last=p>=st.length-1,cur=chips(st[p]);return shead(t,'<div class="m-meta"><span>'+st.length+' etapas</span><span>~'+Math.max(5,st.length*6)+' min</span>'+(done?'<span>Concluída ✓</span>':"")+'</div>')+'<div class="m-bar" style="margin:4px 0 14px"><i style="width:'+((p+1)/st.length*100)+'%"></i></div><section class="m-card m-now"><span class="m-kick">Agora · '+(p+1)+' de '+st.length+'</span><strong>'+e(cur.n)+'</strong>'+(cur.c.length?'<div class="m-tags">'+cur.c.map(function(c){return'<span class="m-chip on">'+e(c)+'</span>'}).join("")+'</div>':"")+'</section>'+timer()+(last?'<button class="m-btn m-cta" data-ck="'+i+'" data-back="1">'+(done?"Marcar como não feita":"Concluir sessão ✓")+'</button>':'<button class="m-btn m-cta" data-nx="'+i+'">Próximo passo ▶</button>')+(p>0?'<button class="m-btn gh" style="width:100%;margin-top:8px" data-pv="'+i+'">‹ Passo anterior</button>':"")+'<h2 class="m-h2">Sequência</h2><div class="m-tl">'+st.map(function(x,j){var c=chips(x);return'<div class="m-step'+(j<p?" ok":j===p?" cur":"")+'"><span class="m-dot">'+(j<p?"✓":j+1)+'</span><div><strong>'+e(c.n)+'</strong>'+(c.c.length?'<div class="m-mu">'+e(c.c.join(" · "))+'</div>':"")+'</div></div>'}).join("")+'</div></div>'}
return shead(t,'<p class="m-mu">'+e(t.d)+'</p>')+timer()+'<button class="m-btn m-cta" data-ck="'+i+'" data-back="1">'+(done?"Marcar como não feita":"Concluir ✓")+'</button></div>'}
function home(){var d=S.day,L=tasks(d),v=pct(d),B={};B.top='<header class="m-top"><div><h1>'+e(hello())+'</h1><p>'+e(D.brand)+'</p></div><div class="m-av" aria-hidden="true">'+e((nome()||D.brand).charAt(0).toUpperCase())+'</div></header>';
B.hero='<section class="m-hero">'+(D.hero?'<img src="'+e(D.hero)+'" alt="'+e(D.brand)+'">':"")+'<div><strong>'+e(plan()?plan().title:D.brand)+'</strong><span>'+e(D.lead||"Sua rotina, um passo por dia.")+'</span></div></section>';
B.days='<nav class="m-days" aria-label="Dias da semana">'+DN.map(function(n,i){return'<button data-day="'+i+'" aria-pressed="'+(i===d)+'">'+n+'</button>'}).join("")+'</nav>';
B.prog='<div class="m-row">'+ring(v)+'<div><strong>'+(v===100?"Dia concluído! 🎉":"Progresso de "+DN[d])+'</strong><div class="m-mu">'+L.filter(function(_,i){return S.done[key(d,i)]}).length+' de '+L.length+' concluídos</div></div></div>';
B.list='<h2 class="m-h2">Hoje, '+DN[d]+'</h2><div class="m-list">'+L.map(function(t,i){return wid(t,i,d)}).join("")+'</div>';B.timer=timer();
var T=document.querySelector(".m-app").getAttribute("data-topology"),O={"focus-runner":["top","list","days","timer","prog","hero"],"bento":["top","prog","hero","list","days","timer"],"timeline":["top","days","list","prog","timer","hero"]}[T]||["top","hero","days","prog","list","timer"];
var LY=document.getElementById("nx-layout");if(LY){try{var lt=JSON.parse(LY.textContent);if(typeof lt==="string"&&lt.indexOf('name="list"')>-1)return lt.replace(/<nx-slot name="(\\w+)"><\\/nx-slot>/g,function(_,k){return B[k]||""})}catch(_){}}
return O.map(function(k){return B[k]}).join("")}
function timer(){return'<section class="m-card m-timer" aria-label="Timer"><div><div class="m-mu">'+(D.timer>=600?"Foco":"Descanso")+'</div><b id="m-tm">'+fmt(TM.left)+'</b></div><div><button class="m-btn" data-tm="go">'+(TM.run?"Pausar":"Iniciar")+'</button> <button class="m-btn gh" data-tm="rs" aria-label="Reiniciar timer">↺</button></div></section>'}
function week(){return'<h1 style="font-size:20px">Semana</h1>'+DN.map(function(n,i){var L=tasks(i);return'<button class="m-task" data-day="'+i+'" data-go="home"><span class="m-ck" style="border-radius:50%">'+pct(i)+'</span><span class="m-tt"><strong>'+n+'</strong><br><span class="m-mu">'+e(L.map(function(t){return t.n}).slice(0,2).join(" · "))+'</span></span></button>'}).join("")}
function prog(){var days=[];for(var k=6;k>=0;k--){var t=new Date(Date.now()-k*864e5).toISOString().slice(0,10);days.push(S.hist[t]||0)}var mx=Math.max.apply(null,days.concat([1])),streak=0;for(var j=0;;j++){var dt=new Date(Date.now()-j*864e5).toISOString().slice(0,10);if(S.hist[dt])streak++;else break}
return'<h1 style="font-size:20px">Evolução</h1><div class="m-card"><div class="m-mu">Sequência</div><b style="font-size:28px">'+streak+' dia(s) 🔥</b></div><div class="m-card"><div class="m-mu">Tarefas concluídas — 7 dias</div><div class="m-chart">'+days.map(function(v){return'<i style="height:'+Math.max(4,v/mx*100)+'%"></i>'}).join("")+'</div></div>'+(S.owner!=null?'<div class="m-card"><div class="m-mu">Painel do dono</div><b style="font-size:24px">'+S.owner+'</b> usuário(s) com progresso salvo</div>':"")}
function prof(){var p=plan();return'<h1 style="font-size:20px">Perfil</h1><div class="m-card"><strong>'+e(nome()||"Visitante")+'</strong>'+(p?'<p class="m-mu">'+e(p.title)+'</p>':"")+'<button class="m-btn gh" data-redo="1">Refazer perguntas</button></div>'
+(document.querySelector('meta[name="nx-app"]')?(localStorage.getItem('nx-user')?'<div class="m-card"><strong>Conta do aplicativo</strong><button class="m-btn gh" onclick="window.nxLogout()">Sair</button></div>':'<div class="m-card"><strong>Conta do aplicativo</strong><button class="m-btn" onclick="window.nxLogin()">Entrar ou criar conta</button></div>'):
+(D.cloud?(C&&C.u?'<div class="m-card"><strong>Sincronizado na nuvem ☁️</strong><p class="m-mu">'+e(S.email||"")+'</p><button class="m-btn gh" data-out="1">Sair</button></div>':'<form class="m-card" id="m-login"><strong>Salvar na nuvem</strong><p class="m-mu">Entre para guardar seu progresso e usar em outros aparelhos.</p><input class="m-in" name="em" type="email" placeholder="Seu e-mail" required autocomplete="email"><input class="m-in" name="pw" type="password" placeholder="Senha (mín. 6)" minlength="6" required style="margin-top:8px" autocomplete="current-password"><button class="m-btn" style="width:100%;margin-top:10px">Entrar ou criar conta</button><p class="m-mu" id="m-lmsg"></p></form>'):'<p class="m-mu">Seu progresso fica salvo neste aparelho.</p>'))}
var TABS=D.tabs&&D.tabs.length===4?D.tabs:[["home","🏠","Início"],["week","🗓️","Semana"],["prog","📈","Evolução"],["prof","👤","Perfil"]];
function r(){var m=document.getElementById("m-main");m.innerHTML=(S.sub!=null&&S.tab==="home"?sub():S.tab==="week"?week():S.tab==="prog"?prog():S.tab==="prof"?prof():home());document.getElementById("m-nav").innerHTML=TABS.map(function(t){return'<button data-tab="'+t[0]+'"'+(S.tab===t[0]?' aria-current="page"':"")+'><span aria-hidden="true">'+t[1]+'</span>'+t[2]+'</button>'}).join("")}
function sheet(t){document.getElementById("m-sh-c").innerHTML='<h3 style="margin:0 0 8px">'+e(t.n)+'</h3><p class="m-mu">'+e(t.d||"Sem detalhes adicionais.")+'</p><button class="m-btn" style="width:100%;margin-top:12px" data-shdone="1">Marcar como concluído</button>';document.getElementById("m-sh").classList.add("on");document.getElementById("m-shbg").classList.add("on")}
function shut(){document.getElementById("m-sh").classList.remove("on");document.getElementById("m-shbg").classList.remove("on")}
var CUR=null;function toggle(i){var k=key(S.day,i);S.done[k]=!S.done[k];var t=new Date().toISOString().slice(0,10);S.hist[t]=Math.max(0,(S.hist[t]||0)+(S.done[k]?1:-1));if(navigator.vibrate)try{navigator.vibrate(12)}catch(_){}save();r()}
document.addEventListener("click",function(v){var b=v.target.closest&&v.target.closest("button");if(!b)return;var g=b.getAttribute.bind(b);
if(g("data-sc")){var q=g("data-sc").split(":");S.log[key(S.day,+q[0])]=+q[1];if(!S.done[key(S.day,+q[0])])toggle(+q[0]);else{save();r()}}else if(g("data-wa")!=null){var wi=+g("data-wa"),wk=key(S.day,wi);S.log[wk]=Math.min(4000,(S.log[wk]||0)+250);if(S.log[wk]>=2000&&!S.done[wk])toggle(wi);else{save();r()}}else if(g("data-tg")!=null){var tq=g("data-tg").split("|"),tk=key(S.day,+tq[0]),jn=document.getElementById("m-jn");if(jn)S.log[tk]=jn.value.slice(0,2000);S.log[tk+":t"]=S.log[tk+":t"]===tq[1]?"":tq[1];save();r()}else if(g("data-js")!=null){var ji=+g("data-js");S.log[key(S.day,ji)]=document.getElementById("m-jn").value.slice(0,2000);if(!S.done[key(S.day,ji)])S.done[key(S.day,ji)]=true;S.sub=null;save();r()}else if(g("data-nx")!=null||g("data-pv")!=null){var sk=key(S.day,+(g("data-nx")||g("data-pv")))+":s";S.log[sk]=Math.max(0,(S.log[sk]||0)+(g("data-nx")!=null?1:-1));if(g("data-nx")!=null&&!TM.run){clearInterval(TM.h);TM.left=D.timer;TM.run=1;TM.h=setInterval(function(){TM.left--;var el=document.getElementById("m-tm");if(TM.left<=0){clearInterval(TM.h);TM.run=0;TM.left=D.timer;if(navigator.vibrate)try{navigator.vibrate([200,100,200])}catch(_){}r();return}if(el)el.textContent=fmt(TM.left)},1000)}save();r();scrollTo(0,0)}else if(g("data-sub")!=null){S.sub=+g("data-sub");r();scrollTo(0,0)}else if(g("data-back")){if(g("data-ck")!=null)toggle(+g("data-ck"));S.sub=null;r()}else if(g("data-tab")){S.tab=g("data-tab");S.sub=null;r();scrollTo(0,0)}else if(g("data-day")!=null){S.day=+g("data-day");if(g("data-go"))S.tab="home";save();r()}else if(g("data-ck")!=null)toggle(+g("data-ck"));else if(g("data-info")!=null){CUR=+g("data-info");sheet(tasks(S.day)[CUR])}else if(g("data-shdone")){if(CUR!=null&&!S.done[key(S.day,CUR)])toggle(CUR);shut()}
else if(g("data-tm")==="go"){if(TM.run){clearInterval(TM.h);TM.run=0}else{TM.run=1;TM.h=setInterval(function(){TM.left--;var el=document.getElementById("m-tm");if(TM.left<=0){clearInterval(TM.h);TM.run=0;TM.left=D.timer;if(navigator.vibrate)try{navigator.vibrate([200,100,200])}catch(_){}r();return}if(el)el.textContent=fmt(TM.left)},1000)}r()}else if(g("data-tm")==="rs"){clearInterval(TM.h);TM.run=0;TM.left=D.timer;r()}
else if(g("data-redo")){S.a={};save();onb()}else if(g("data-out")&&C){C.sb.auth.signOut().then(function(){C.u=null;r()})}});
document.getElementById("m-shbg").onclick=shut;var y0=0;var sh=document.getElementById("m-sh");sh.addEventListener("touchstart",function(v){y0=v.touches[0].clientY},{passive:true});sh.addEventListener("touchend",function(v){if(v.changedTouches[0].clientY-y0>60)shut()});
document.addEventListener("submit",function(v){if(v.target.id!=="m-login"||!C)return;v.preventDefault();var f=v.target,em=f.em.value.trim(),pw=f.pw.value,msg=document.getElementById("m-lmsg");msg.textContent="Entrando...";C.sb.auth.signInWithPassword({email:em,password:pw}).then(function(x){if(!x.error)return x;return C.sb.auth.signUp({email:em,password:pw})}).then(function(x){if(x.error){msg.textContent=x.error.message;return}var s=x.data.session;if(!s){msg.textContent="Confirme seu e-mail para concluir.";return}C.u=s.user.id;S.email=s.user.email;pull()})});
function steps(){if(F)return F.steps;var o=D.features.slice(0,3).map(function(f){return{l:f.name,v:f.name}});if(o.length<2)o=[{l:"Começar do zero",v:"zero"},{l:"Evoluir o que já faço",v:"evoluir"},{l:"Manter a constância",v:"manter"}];return[{id:"name",q:"Olá! Qual é o seu nome?",t:"text",next:"goal"},{id:"goal",q:"{nome}, qual é o seu foco principal?",t:"opt",opts:o.map(function(x){x.next="freq";return x})},{id:"freq",q:"Quantos dias por semana você quer usar o "+D.brand+", {nome}?",t:"opt",opts:[{l:"3 dias",v:"3"},{l:"5 dias",v:"5"},{l:"Todos os dias",v:"7"}]}]}
function onb(){var ST=steps(),FL={steps:ST},o=document.getElementById("m-onb");o.style.display="flex";function show(id){var s=ST.filter(function(x){return x.id===id})[0];if(!s){o.innerHTML='<div class="m-spin" role="status" aria-label="Montando"></div><h2 style="text-align:center;margin:0">Montando seu plano'+(nome()?", "+e(nome()):"")+'...</h2>';setTimeout(function(){S.a.__done=1;save();o.style.display="none";r()},1600);return}var ix=ST.indexOf(s);
var h='<div class="m-bar" role="img" aria-label="Etapa '+(ix+1)+' de '+(ST.length+1)+'"><i style="width:'+Math.round((ix+1)/(ST.length+1)*100)+'%"></i></div><h2>'+e(askText(s,S.a))+'</h2>';if(s.t==="opt")h+=s.opts.map(function(x){return'<button class="m-opt" data-v="'+e(x.v)+'">'+e(x.l)+'</button>'}).join("");else h+='<input class="m-in" id="m-oin" aria-label="'+e(askText(s,S.a))+'" '+(s.t==="num"?'inputmode="decimal"':'autocomplete="given-name"')+'><button class="m-btn" id="m-ook" style="width:100%;margin-top:12px">Continuar</button>';o.innerHTML=h;
function go(v){S.a[s.id]=v;save();var n=nextStep(FL,s.id,v);show(n||"__end")}o.querySelectorAll("[data-v]").forEach(function(b){b.onclick=function(){go(b.getAttribute("data-v"))}});var ok=document.getElementById("m-ook"),inp=document.getElementById("m-oin");if(ok){inp.focus();ok.onclick=function(){var v=inp.value.trim();if(!v)return;var er=checkNum(s,v);var m=document.getElementById("m-oer");if(er){if(!m){m=document.createElement("p");m.id="m-oer";m.className="m-mu";m.setAttribute("role","alert");m.style.color="#d33";ok.after(m)}m.textContent=er;return}go(s.t==="num"?String(Number(v.replace(",","."))):v)};inp.onkeydown=function(k){if(k.key==="Enter")ok.click()}}}show("name")}
function pull(){if(!C||!C.u)return;C.sb.from("nx_app_state").select("state").eq("app_id",D.cloud.app).eq("user_id",C.u).maybeSingle().then(function(x){var m=x.data&&x.data.state&&x.data.state.mod;if(m){S.a=Object.assign({},m.a||{},S.a.__done?S.a:{});S.done=Object.assign({},m.done||{},S.done);S.hist=Object.assign({},m.hist||{},S.hist);S.log=Object.assign({},m.log||{},S.log)}save();r()});
C.sb.from("nx_app_roles").select("role").eq("app_id",D.cloud.app).eq("user_id",C.u).maybeSingle().then(function(x){if(!x.data)return;C.sb.from("nx_app_state").select("user_id",{count:"exact",head:true}).eq("app_id",D.cloud.app).then(function(y){S.owner=y.count||0;r()})})}
window.addEventListener('nx-state-ready',function(){try{var m=JSON.parse(localStorage.getItem(K)||'{}');S.a=m.a||{};S.done=m.done||{};S.hist=m.hist||{};S.log=m.log||{};if(m.day!=null)S.day=m.day;r();if(S.a.__done)document.getElementById('m-onb').style.display='none'}catch(_){}});
if(D.cloud&&!document.querySelector('meta[name="nx-app"]')){import("https://esm.sh/@supabase/supabase-js@2").then(function(m){C={sb:m.createClient(D.cloud.url,D.cloud.key,{auth:{storageKey:"nx_auth_"+D.cloud.app}})};C.sb.auth.getSession().then(function(x){var s=x.data.session;if(s){C.u=s.user.id;S.email=s.user.email;pull()}r()})}).catch(function(){})}
r();if(!S.a.__done)onb()})()`;

/** Barra inferior blindada: sempre 4 abas com os mesmos ids/ordem; só nome e ícone seguem o nicho. */
export function dockTabs(niche: string | null, text = ""): [string, string, string][] {
  const t = `${niche ?? ""} ${text}`.toLowerCase();
  const L = (a: string[], b: string[]): [string, string, string][] => [["home", b[0], a[0]], ["week", b[1], a[1]], ["prog", b[2], a[2]], ["prof", "👤", "Perfil"]];
  if (/reabilit|fisio|sa[uú]de|cl[ií]nic|dor\b/.test(t)) return L(["Hoje", "Sessões", "Recuperação"], ["🩺", "🗓️", "📈"]);
  if (/pele|skin|derm|beleza/.test(t)) return L(["Rotina", "Semana", "Diário"], ["✨", "🗓️", "📔"]);
  if (/estud|enem|concurso|vestibular|idioma|ingl[eê]s/.test(t)) return L(["Hoje", "Cronograma", "Desempenho"], ["📚", "🗓️", "📊"]);
  if (/finan|dinheiro|gasto|or[cç]amento/.test(t)) return L(["Resumo", "Mês", "Metas"], ["💰", "🗓️", "🎯"]);
  if (/dieta|nutri|aliment|refei/.test(t)) return L(["Hoje", "Cardápio", "Evolução"], ["🥗", "🗓️", "📈"]);
  if (/treino|academia|muscula|fitness|corrida|atleta/.test(t)) return L(["Treino", "Semana", "Evolução"], ["🏋️", "🗓️", "📈"]);
  if (/h[aá]bito|medita|sono|bem-estar/.test(t)) return L(["Hoje", "Hábitos", "Progresso"], ["🌿", "🗓️", "📈"]);
  return L(["Início", "Semana", "Evolução"], ["🏠", "🗓️", "📈"]);
}

/** HTML completo do app modular. Nunca lança; dados do prompt apenas. */
export function renderModularApp(spec: ModularSpec, opts: { hero?: string | null; cloud?: { url: string; key: string; app: string } | null } = {}): string {
  const light = spec.theme === "light";
  const vars = light
    ? `--bg:#f6f7f9;--fg:#11181c;--card:#fff;--bd:#e2e5ea;--mu:#687076;--ac:${spec.color}`
    : `--bg:#0e1013;--fg:#eceef0;--card:#181b20;--bd:#2a2f36;--mu:#9ba1a6;--ac:${spec.color}`;
  const dna = spec.dna ?? visualDna(spec.brand, spec.lead);
  const fns = `var askText=${askText.toString()};var nextStep=${nextStep.toString()};var buildPlan=${buildPlan.toString()};var checkNum=${checkNum.toString()};`;
  const data = JSON.stringify({ brand: spec.brand, lead: spec.lead, timer: spec.timer, features: spec.features, flow: spec.flow ? { steps: spec.flow.steps } : null, niche: spec.flow?.niche ?? null, tabs: dockTabs(spec.flow?.niche ?? null, `${spec.brand} ${spec.lead}`), hero: opts.hero ?? null, cloud: opts.cloud ?? null }).replace(/</g, "\\u003c");
  const og = /^https:\/\//.test(opts.hero ?? "") ? `<meta property="og:image" content="${esc(opts.hero!)}"><meta name="twitter:card" content="summary_large_image">` : `<meta name="twitter:card" content="summary">`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="${spec.color}"><title>${esc(spec.brand)}</title><meta name="description" content="${esc(spec.lead || spec.brand)}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(spec.brand)}"><meta property="og:description" content="${esc(spec.lead || spec.brand)}">${og}<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${dna.font.family}&display=swap"><style>:root{${vars}}${CSS}${dnaCss(dna, light)}</style></head><body><div class="m-app" data-app="modular" data-dna="${esc(dna.signature)}" data-topology="${dna.topology}"><main id="m-main"></main></div><nav class="m-nav" id="m-nav" aria-label="Navegação"></nav><div class="m-sheet-bg" id="m-shbg"></div><section class="m-sheet" id="m-sh" role="dialog" aria-label="Detalhes"><div class="m-grab"></div><div id="m-sh-c"></div></section><div class="m-onb" id="m-onb" style="display:none" role="dialog" aria-label="Boas-vindas"></div><script type="application/json" id="m-data">${data}</script>${entryGate(spec.brand)}<script>${fns}${RUNTIME}</script></body></html>`;
}

/** Cena fotográfica lifestyle do banner, extraída do próprio prompt (qualquer nicho). */
export function modularHeroPrompt(prompt: string, brand: string, sceneOverride?: string | null): string {
  const p = String(prompt ?? "");
  // Remove palavras de "app/celular" para a IA não desenhar mãos segurando telefone.
  const ctx = p.replace(/\b(aplicativos?|apps?|mobile(-first)?|celular(es)?|smartphones?|telas?|abas?)\b/gi, "").replace(/\s+/g, " ").slice(0, 220);
  if (sceneOverride) return `Premium cinematic cover photograph for "${brand}": ${sceneOverride}. Photorealistic, volumetric light, wide composition with calm darker area at the bottom for text. Strictly no hands, no phones, no screens, no devices, no text, no letters, no logos, no watermark`;
  const scene = heroSceneFor(p);
  return `Vivid cinematic premium cover photograph for the high-end brand "${brand}". Show the real place of this niche at its most impressive: ${scene}. Context: ${ctx}. Professional luxury editorial photography for this specific niche (Architectural Digest / GQ level), volumetric studio-grade lighting, rich vibrant true-to-life colors, deep contrast and depth of field, immersive and alive, wide composition with calm darker area at the bottom for overlaid text, ultra sharp, photorealistic. Strictly no hands, no phones, no smartphones, no screens, no mockups, no devices, no 3D render, no illustration, no stock-photo clichés, no text, no letters, no logos, no watermark`;
}

/** Cena fotográfica por nicho: o lugar real do negócio, nunca alguém usando o app. */
export function heroSceneFor(prompt: string): string {
  const t = String(prompt ?? "").toLowerCase();
  if (/hospital|cl[ií]nica|m[eé]dic|sa[uú]de|consult[oó]rio|odonto|dentist|laborat/.test(t)) return "High-end modern hospital or medical center: bright sunlit minimalist reception with glass, white surfaces and warm wood, calm and clean, Architectural Digest style";
  if (/barbear|barber/.test(t)) return "Upscale luxury barbershop interior: vintage leather barber chairs, warm amber lighting, dark wood and brass, mirrors, high-end editorial look";
  if (/sal[aã]o|beleza|est[eé]tica|manicure|spa\b/.test(t)) return "Elegant modern beauty salon interior: soft light, clean styling stations, plants, refined premium atmosphere";
  if (/restaurante|pizzar|hamburg|caf[eé]|bistr|\bbar(?:es)?\b|lanchonete|cozinha/.test(t)) return "Inviting upscale restaurant interior with beautifully plated signature dish in the foreground, warm ambient light";
  if (/academia|fitness|crossfit|pilates|treino|yoga/.test(t)) return "Premium modern gym or studio interior, natural light, clean equipment, motivating atmosphere";
  if (/hotel|pousada|resort/.test(t)) return "Luxury hotel lobby or resort view, golden hour light, refined architecture";
  if (/advoca|escrit[oó]rio|cowork|contab|consultoria|empresa/.test(t)) return "Modern corporate office interior with natural light, glass and wood, sophisticated and calm";
  if (/escola|curso|faculdade|educa/.test(t)) return "Bright modern campus or classroom architecture, natural light, inspiring";
  if (/pet|veterin/.test(t)) return "Bright modern veterinary clinic interior with a calm happy dog, clean and warm";
  return "The real physical place where this business operates, shown as a beautiful architectural interior or exterior";
}
