/**
 * Soberania do prompt (puro): quando o usuário declara as abas/telas do app ("Aba Farmácia",
 * "1. Planos", "abas: A, B e C"), o app nasce exatamente com essas abas e o conteúdo escrito
 * sob cada uma — sem dias da semana, checklist, cesta ou rastreio que não foram pedidos.
 */
export type DeclaredTab = { title: string; lines: string[] };

const HEAD = /^\s*(?:#{1,6}\s*)?(?:\d{1,2}\s*[.)\-–]\s*)?(?:\*\*)?\s*(?:aba|tela|se[cç][aã]o)\s*(?:\d{1,2}\s*)?[:\-–.]?\s*(?:d[eoa]s?\s+)?([^\n]+)$/i;
const STYLE = /\b(cor(?:es)?|estilo|design|visual|paleta|fonte|tipografia|layout|premium|moderno|minimalista|mobile-?first)\b|#[0-9a-f]{3,8}\b/i;
const ROUTINE = /\b(rotinas?|h[aá]bitos?|treinos?|checklist|hidrata[cç][aã]o)\b/i;

const clean = (s: string) => s.replace(/\*\*/g, "").replace(/^[\s\-–•*>]+/, "").replace(/[.;:]+$/, "").trim();
const titleOf = (raw: string) => {
  const t = clean(raw).split(/\s*(?::|\s[-–]\s|\(|,|\bonde\b|\bcom\b|\bque\b)\s*/i)[0].trim();
  const w = t.split(/\s+/).slice(0, 3).join(" ");
  return w ? w.charAt(0).toUpperCase() + w.slice(1) : "";
};

export function extractDeclaredTabs(prompt: string): DeclaredTab[] {
  const p = String(prompt ?? "");
  const tabs: DeclaredTab[] = []; let cur: DeclaredTab | null = null;
  for (const line of p.split(/\r?\n/)) {
    const m = line.match(HEAD);
    if (m && !/^s\b/i.test(m[1])) {
      const title = titleOf(m[1]);
      if (title && title.length <= 28 && !tabs.some((t) => t.title.toLowerCase() === title.toLowerCase())) {
        cur = { title, lines: [] }; tabs.push(cur);
        const rest = clean(m[1].slice(m[1].search(/[:\-–]/) + 1));
        if (/[:\-–]/.test(m[1]) && rest && rest.length > 3) cur.lines.push(rest);
        continue;
      }
    }
    const t = clean(line);
    if (cur && t && !STYLE.test(t) && t.length >= 3) cur.lines.push(t);
  }
  if (tabs.length < 2) {
    const inl = p.match(/\babas?\s*(?:\([^)]*\))?\s*:?\s*([^.\n]{3,200})/i);
    if (inl) {
      const names = inl[1].split(/\s*(?:,|;|\be\b|\/)\s*/).map(titleOf).filter((n) => n && n.length <= 28);
      if (names.length >= 2) return names.slice(0, 5).map((title) => ({ title, lines: [] }));
    }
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
  const hex = String(prompt ?? "").match(/#[0-9a-f]{6}\b/i);
  if (hex) return hex[0];
  const p = String(prompt ?? "").toLowerCase();
  if (/\bvermelh/.test(p)) return "#DC2626";
  if (/\bverde\b/.test(p)) return "#16A34A";
  if (/\broxo|violeta/.test(p)) return "#7C3AED";
  if (/\blaranja/.test(p)) return "#EA580C";
  if (/\bpreto|escuro/.test(p)) return "#111827";
  return "#2563EB";
}

export function renderTabbedApp(brand: string, prompt: string, tabs: DeclaredTab[], hero?: string | null): string {
  const color = pickPromptColor(prompt);
  const screen = (t: DeclaredTab, i: number) => {
    const items = t.lines.map((l) => {
      const price = l.match(PRICE)?.[0];
      const [name, ...rest] = l.replace(PRICE, "").split(/\s*[:\-–]\s+/);
      return price
        ? `<article class="c"><div><b>${esc(clean(name))}</b>${rest.length ? `<p>${esc(rest.join(" — "))}</p>` : ""}</div><span class="pr">${esc(price)}</span></article>`
        : `<article class="c"><p>${esc(l)}</p></article>`;
    }).join("");
    return `<section class="s${i ? "" : " on"}" id="t${i}"><h2>${esc(t.title)}</h2>${i === 0 && hero ? `<img class="hero" src="${esc(hero)}" alt="">` : ""}${items || `<p class="e">Conteúdo desta aba em breve.</p>`}</section>`;
  };
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(brand)}</title>
<style>:root{--p:${color}}*{box-sizing:border-box}body{margin:0;font-family:system-ui,sans-serif;background:#fff;color:#111;padding-bottom:76px}header{background:var(--p);color:#fff;padding:18px 16px;font-weight:700;font-size:20px}.s{display:none;padding:16px}.s.on{display:block}h2{margin:0 0 12px;color:var(--p)}.hero{width:100%;border-radius:14px;margin-bottom:12px}.c{display:flex;justify-content:space-between;gap:12px;align-items:center;border:1px solid #eee;border-radius:14px;padding:14px;margin-bottom:10px}.c p{margin:4px 0 0;color:#555}.pr{font-weight:700;color:var(--p);white-space:nowrap}.e{color:#777}.m-nav{position:fixed;bottom:0;left:0;right:0;display:flex;background:#fff;border-top:1px solid #eee}.m-nav button{flex:1;border:0;background:none;padding:14px 4px;font-size:12px;color:#666}.m-nav button.on{color:var(--p);font-weight:700}</style></head>
<body><header>${esc(brand)}</header>${tabs.map(screen).join("")}
<nav class="m-nav">${tabs.map((t, i) => `<button data-t="${i}"${i ? "" : ' class="on"'}>${esc(t.title)}</button>`).join("")}</nav>
<script>document.querySelectorAll('.m-nav button').forEach(function(b){b.onclick=function(){document.querySelectorAll('.s,.m-nav button').forEach(function(e){e.classList.remove('on')});document.getElementById('t'+b.dataset.t).classList.add('on');b.classList.add('on');scrollTo(0,0)}})</script></body></html>`;
}
