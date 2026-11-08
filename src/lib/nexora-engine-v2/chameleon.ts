// Motor Camaleão Universal (puro): apps digitais (sem preço, endereço ou telefone) ganham
// identidade própria — tipografia, geometria, superfícies e anatomia de cartão por natureza.
// Apps de negócio físico nunca entram aqui.
export type DigitalKind = "reading" | "notes" | "tasks" | "finance" | "study" | "generic";
const PRICE = /R\$\s?\d/;
const PHYS = /(?:rua|av\.|avenida|alameda|travessa|rodovia)\s|whats|\(\d{2}\)\s?\d|telefone|delivery|entrega|card[aá]pio|barbear|cl[ií]nica|sal[aã]o|restaurante|loja\b|agendar|agendamento/i;
export function isDigitalApp(prompt: string): boolean {
  return !PRICE.test(prompt) && !PHYS.test(prompt);
}
export function digitalKind(prompt: string): DigitalKind {
  const p = prompt.toLowerCase();
  if (/leitura|livro|biblioteca|leitor|romance|cap[ií]tulo/.test(p)) return "reading";
  if (/tarefa|to-?do|checklist|pend[eê]ncia|afazer/.test(p)) return "tasks";
  if (/finan[cç]|gasto|despesa|or[cç]amento|carteira|investiment/.test(p)) return "finance";
  if (/estud|flashcard|revis[aã]o|mat[eé]ria|resumo/.test(p)) return "study";
  if (/nota|anota[cç]|ideia|rascunho|di[aá]rio|journal/.test(p)) return "notes";
  return "generic";
}
const FONT: Record<DigitalKind, [string, string]> = {
  reading: ["Playfair Display", "Lora"], notes: ["Fraunces", "Inter Tight"], tasks: ["Manrope", "Manrope"],
  finance: ["Sora", "IBM Plex Sans"], study: ["Space Grotesk", "DM Sans"], generic: ["Outfit", "Figtree"],
};
const RAD: Record<DigitalKind, number> = { reading: 20, notes: 18, tasks: 12, finance: 14, study: 16, generic: 18 };
export function fontLink(k: DigitalKind): string {
  const fam = [...new Set(FONT[k])].map((f) => "family=" + f.replace(/ /g, "+") + ":wght@400;600;700").join("&");
  return `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fam}&display=swap">`;
}
export function digitalCss(k: DigitalKind, dark: boolean): string {
  const [h, b] = FONT[k], r = RAD[k];
  const l = dark ? ["#0b0b0d", "#141417", "#1b1b1f", "#232328"] : ["#f7f6f3", "#ffffff", "#fbfaf8", "#f1efea"];
  return `<style id="nx-chameleon">:root{--bg:${l[0]};--sf:${l[1]};--s2:${l[2]};--s3:${l[3]};--r:${r}px}body{font-family:"${b}",ui-sans-serif,system-ui,sans-serif!important;background-image:none!important}h1,h2,header,.dg b,.gr b{font-family:"${h}",Georgia,serif}.c,.ov,.dg{border-radius:var(--r)!important}.hc{min-height:200px!important;border-radius:0 0 var(--r) var(--r)!important}.dsr{display:flex;gap:8px;align-items:center;margin:16px 0 12px;padding:12px 14px;border-radius:999px;background:var(--s2);border:1px solid var(--bd)}.dsr input{flex:1;border:0;background:none;color:var(--tx);font:inherit;outline:0}.dch{display:flex;gap:8px;overflow-x:auto;margin:0 -16px 14px;padding:0 16px}.dch button{flex:none;border:1px solid var(--bd);background:var(--s2);color:var(--mu);border-radius:999px;padding:7px 14px;font:600 12.5px inherit}.dch button.on{background:var(--p);color:#fff;border-color:var(--p)}.dg{display:flex;flex-direction:column;gap:6px;background:var(--sf);border:1px solid var(--bd);padding:16px;margin-bottom:10px;box-shadow:var(--sh)}.dg b{font-size:16px;line-height:1.3}.dg p{margin:0;color:var(--mu);font-size:13.5px;line-height:1.55}.dg time{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--mu)}.dk-book{flex-direction:row;align-items:center;gap:14px}.dk-book .cv{flex:none;width:62px;aspect-ratio:2/3;border-radius:6px;display:grid;place-items:center;padding:6px;text-align:center;font:700 10px/1.15 "${h}",serif;color:#f5e6c4;background:linear-gradient(160deg,color-mix(in srgb,var(--p) 70%,#000),#120d08);box-shadow:4px 6px 14px -6px rgba(0,0,0,.6)}.dk-book .bar{height:4px;border-radius:4px;background:var(--s3);overflow:hidden;margin-top:6px}.dk-book .bar i{display:block;height:100%;background:var(--p)}.dk-quote{border-left:3px solid var(--p)!important;border-radius:4px var(--r) var(--r) 4px!important}.dk-quote p{font-style:italic;color:var(--tx);font-size:15px;font-family:"${h}",serif}.dk-task{flex-direction:row;align-items:center;gap:12px}.dk-task input{width:22px;height:22px;accent-color:var(--p);flex:none}.dk-task.dn b{text-decoration:line-through;opacity:.5}.dk-fin b{font-variant-numeric:tabular-nums}.dg .tg{align-self:flex-start;font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;color:var(--p);background:color-mix(in srgb,var(--p) 14%,transparent)}.dfab{position:fixed;right:18px;bottom:96px;z-index:7;width:56px;height:56px;border-radius:50%;border:0;background:var(--p);color:#fff;font-size:28px;box-shadow:0 12px 28px -8px var(--p)}</style>`;
}
const e = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Cartão por natureza do app; texto sempre vem do prompt. */
export function digitalCard(k: DigitalKind, tab: string, line: string, i: number): string {
  const raw = line.replace(/^[-–•*\s]+/, "");
  const [name, ...rest] = raw.split(/\s*[—–:\-]\s+/);
  const d = rest.join(" — "), tag = e(tab);
  if (/cita[cç]|trecho|frase/i.test(tab) || /^["“]/.test(raw)) return `<article class="dg dk-quote" data-k="info" data-d="${e(raw)}"><p>${e(raw.replace(/^["“]|["”]$/g, ""))}</p></article>`;
  if (k === "reading" && /livro|biblioteca|lendo|estante|leitura/i.test(tab)) {
    const pct = raw.match(/(\d{1,3})\s?%/)?.[1];
    return `<article class="dg dk-book" data-k="info" data-d="${e(raw)}"><span class="cv">${e(name)}</span><div style="flex:1;min-width:0"><b>${e(name)}</b>${d ? `<p>${e(d)}</p>` : ""}${pct ? `<div class="bar"><i style="width:${Math.min(100, +pct)}%"></i></div>` : ""}</div></article>`;
  }
  if (k === "tasks" || /tarefa|checklist|pend/i.test(tab)) { const id = `nx-tk-${i}-${e(name).slice(0, 20).replace(/\W/g, "")}`; return `<label class="dg dk-task" data-k="info" data-d="${e(raw)}"><input type="checkbox" data-tk="${id}"><div><b>${e(name)}</b>${d ? `<p>${e(d)}</p>` : ""}</div></label>`; }
  return `<article class="dg${k === "finance" ? " dk-fin" : ""}" data-k="info" data-d="${e(raw)}"><span class="tg">${tag}</span><b>${e(name)}</b>${d ? `<p>${e(d)}</p>` : ""}</article>`;
}
export function digitalChrome(tabs: string[]): string {
  return `<div class="dsr"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="nx-q" placeholder="Buscar" aria-label="Buscar"></div><div class="dch">${["Tudo", ...tabs].map((t, i) => `<button type="button" data-ch="${e(t)}"${i ? "" : ' class="on"'}>${e(t)}</button>`).join("")}</div>`;
}
export const DIGITAL_JS = `<script>(function(){var q=document.getElementById('nx-q');q&&(q.oninput=function(){var v=q.value.toLowerCase();document.querySelectorAll('.dg').forEach(function(c){c.style.display=c.textContent.toLowerCase().indexOf(v)>=0?'':'none'})});document.querySelectorAll('[data-ch]').forEach(function(b){b.onclick=function(){document.querySelectorAll('[data-ch]').forEach(function(x){x.classList.remove('on')});b.classList.add('on');var t=b.dataset.ch;document.querySelectorAll('.dg').forEach(function(c){var tg=c.querySelector('.tg');c.style.display=t==='Tudo'||!tg||tg.textContent===t?'':'none'})}});document.querySelectorAll('[data-tk]').forEach(function(x){var k=x.dataset.tk;x.checked=localStorage.getItem(k)==='1';x.closest('.dg').classList.toggle('dn',x.checked);x.onchange=function(){localStorage.setItem(k,x.checked?'1':'0');x.closest('.dg').classList.toggle('dn',x.checked)}})})()</script>`;
