/**
 * Soberania do prompt (puro): quando o usuário declara as abas/telas do app ("Aba Farmácia",
 * "1. Planos", "abas: A, B e C"), o app nasce exatamente com essas abas e o conteúdo escrito
 * sob cada uma — sem dias da semana, checklist, cesta ou rastreio que não foram pedidos.
 */
import { pickAccentHex } from "./app-blueprint";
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
    const inl = p.match(/\babas?\s*(?:\([^)]*\))?\s*:\s*([^.\n]{3,200})/i);
    if (inl) {
      const names = inl[1].split(/\s*(?:,|;|\be\b|\/)\s*/).map(titleOf).filter((n) => n && n.length <= 28);
      if (names.length >= 2) return names.slice(0, 5).map((title) => ({ title, lines: [] }));
    }
    const prose = proseTabs(p);
    if (prose.length >= 2) return fillProse(p, prose.slice(0, 5));
    return [];
  }
  return tabs.slice(0, 5);
}

/** O prompt declarou ≥2 abas e não pediu um app de rotina → as abas do prompt mandam. */
export function hasSovereignTabs(prompt: string): boolean {
  return !ROUTINE.test(String(prompt ?? "")) && extractDeclaredTabs(prompt).length >= 2;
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
  const m = p.match(/^\s*(?:aplicativo|app)\b[^:\n]{0,40}:\s*([^\n]{3,60})$/im)
    ?? p.match(/\b(?:aplicativo|app)\b[^\n.:]{0,30}?\bpara\s+(?:o|a|os|as)\s+([A-ZÀ-Ú][^\n.,;:]{2,60})/);
  return m ? m[1].replace(/[.;]+$/, "").trim() : null;
}

/** Motor Camaleão: ação genérica deduzida do que o item é — nunca de um molde de nicho. */
export type ChameleonAct = "reserve" | "order" | "plan";
export const ACT_LABEL: Record<ChameleonAct, string> = { reserve: "Reservar", order: "Adicionar", plan: "Assinar" };
export function actOf(tab: string, line: string): ChameleonAct {
  const s = `${tab} ${line}`.toLowerCase();
  if (/\/\s*m[eê]s|mensal|\bplanos?\b|assinatura/.test(s)) return "plan";
  if (/\/\s*(?:hora|h|dia|di[aá]ria|noite|sess[aã]o)\b|reserv|agend|sala|consulta|sess[aã]o/.test(s)) return "reserve";
  return "order";
}
const WA = (p: string) => { const m = p.match(/(?:whats\w*|telefone|contato)[^\d+]{0,20}(\+?55)?\s*\(?(\d{2})\)?\s*(9?\d{4})[-\s]?(\d{4})/i); return m ? `55${m[2]}${m[3]}${m[4]}` : ""; };

export function renderTabbedApp(brand: string, prompt: string, tabs: DeclaredTab[], hero?: string | null): string {
  const color = pickPromptColor(prompt);
  const screen = (t: DeclaredTab, i: number) => {
    const items = t.lines.map((l) => {
      const price = l.match(PRICE)?.[0];
      const [name, ...rest] = l.replace(PRICE, "").split(/\s*[:\-–]\s+/);
      const a = actOf(t.title, l), n = esc(clean(name)), d = esc(rest.join(" — ")), pr = esc(price ?? "");
      // data-k/n/d/p/a: marcadores estáveis para a IA redesenhar o cartão (applyTabsShell) sem perder dados/ação.
      return price
        ? `<article class="c" data-k="item" data-n="${n}" data-d="${d}" data-p="${pr}" data-a="${a}"><div><b>${n}</b>${rest.length ? `<p>${d}</p>` : ""}</div><div class="ac"><span class="pr">${pr}</span><button class="go" data-act="${a}" data-item="${n}" data-price="${pr}">${ACT_LABEL[a]}</button></div></article>`
        : `<article class="c" data-k="info" data-d="${esc(l)}"><p>${esc(l)}</p></article>`;
    }).join("");
    return `<section class="s${i ? "" : " on"}" id="t${i}"><h2>${esc(t.title)}</h2>${i === 0 && hero ? `<img class="hero" src="${esc(hero)}" alt="">` : ""}${items}${/^(perfil|conta|login)/i.test(t.title) ? `<form class="c f" onsubmit="event.preventDefault();this.querySelector('small').textContent='Dados salvos neste aparelho.';localStorage.setItem('nx-perfil',JSON.stringify(Object.fromEntries(new FormData(this))))"><input name="nome" placeholder="Nome" required><input name="email" type="email" placeholder="E-mail" required><input name="tel" placeholder="Telefone"><button>Entrar / Criar conta</button><small></small></form>` : items ? "" : `<p class="e">Conteúdo desta aba em breve.</p>`}</section>`;
  };
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(brand)}</title>
<style>:root{--p:${color}}*{box-sizing:border-box}body{margin:0;font-family:system-ui,sans-serif;background:#fff;color:#111;padding-bottom:76px}header{background:var(--p);color:#fff;padding:18px 16px;font-weight:700;font-size:20px}.s{display:none;padding:16px}.s.on{display:block}h2{margin:0 0 12px;color:var(--p)}.hero{width:100%;border-radius:14px;margin-bottom:12px}.c{display:flex;justify-content:space-between;gap:12px;align-items:center;border:1px solid #eee;border-radius:14px;padding:14px;margin-bottom:10px}.c p{margin:4px 0 0;color:#555}.pr{font-weight:700;color:var(--p);white-space:nowrap}.e{color:#777}.ac{display:flex;flex-direction:column;align-items:flex-end;gap:6px}.go{border:0;border-radius:999px;padding:8px 14px;background:var(--p);color:#fff;font-weight:700;font-size:13px}.toast{position:fixed;left:16px;right:16px;bottom:86px;background:#111;color:#fff;padding:12px 14px;border-radius:12px;opacity:0;transition:.25s;pointer-events:none}.toast.on{opacity:1}.f{flex-direction:column;align-items:stretch}.f input{padding:12px;border:1px solid #ddd;border-radius:10px}.f button{padding:12px;border:0;border-radius:10px;background:var(--p);color:#fff;font-weight:700}.m-nav{position:fixed;bottom:0;left:0;right:0;display:flex;background:#fff;border-top:1px solid #eee}.m-nav button{flex:1;border:0;background:none;padding:14px 4px;font-size:12px;color:#666}.m-nav button.on{color:var(--p);font-weight:700}</style></head>
<body data-app="tabbed"><header>${esc(brand)}</header>${tabs.map(screen).join("")}
<nav class="m-nav">${tabs.map((t, i) => `<button data-t="${i}"${i ? "" : ' class="on"'}>${esc(t.title)}</button>`).join("")}</nav>
<div class="toast" id="nx-toast"></div><script>(function(){var W=${JSON.stringify(WA(prompt))},K='nx-acts',T=document.getElementById('nx-toast');document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-act]');if(!b)return;try{var a=b.dataset.act,i=b.dataset.item,p=b.dataset.price,L=JSON.parse(localStorage.getItem(K)||'[]');L.push({a:a,i:i,p:p,t:Date.now()});localStorage.setItem(K,JSON.stringify(L.slice(-50)));var n=L.filter(function(x){return x.a==='order'}).length;T.textContent=a==='order'?i+' adicionado ('+n+' na comanda)':(a==='plan'?'Plano '+i+' solicitado':'Reserva de '+i+' solicitada');T.classList.add('on');setTimeout(function(){T.classList.remove('on')},2200);if(W&&a!=='order')window.open('https://wa.me/'+W+'?text='+encodeURIComponent((a==='plan'?'Quero assinar: ':'Quero reservar: ')+i+' ('+p+')'),'_blank')}catch(_){}})})();</script><script>document.querySelectorAll('.m-nav button').forEach(function(b){b.onclick=function(){document.querySelectorAll('.s,.m-nav button').forEach(function(e){e.classList.remove('on')});document.getElementById('t'+b.dataset.t).classList.add('on');b.classList.add('on');scrollTo(0,0)}})</script></body></html>`;
}
