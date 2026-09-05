/**
 * NEXORA — REGRA GLOBAL DE NAVEGAÇÃO DOS SITES GERADOS.
 *
 * Header minimalista: [LOGO] .......... [☰]
 * Serviços, Depoimentos e Contato NUNCA aparecem como links soltos no topo:
 * ficam dentro do menu ☰ (canto superior direito) e abrem como ÁREAS
 * independentes (header + identidade + footer preservados), não como simples
 * âncoras de rolagem.
 *
 * Função pura e idempotente — aplicada no reparo da geração e na publicação.
 */

export const NX_MENU_MARK = 'data-nx-menu="true"';

type MenuItem = { label: string; href: string };

const SECONDARY = [
  { key: "servicos", label: "Serviços", rx: /servi[cç]os?|card[aá]pio|menu de|tratamentos?|planos?/i },
  { key: "depoimentos", label: "Depoimentos", rx: /depoimentos?|avalia[cç][oõ]es|testemunhos?|testimonials/i },
  { key: "contato", label: "Contato", rx: /contatos?|fale conosco|contact/i },
] as const;

const stripTags = (value: string) => value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** Remove uma injeção anterior para que a regra seja reaplicável. */
function stripPrevious(html: string) {
  return html
    .replace(/<!--nx-menu-->[\s\S]*?<!--\/nx-menu-->/gi, "")
    .replace(/<button\b[^>]*data-nx-menu-toggle[^>]*>[\s\S]*?<\/button>/gi, "")
    .replace(/\sdata-nx-menu=["']true["']/gi, "");
}

const MENU_STYLE = `<style id="nx-menu-style">
.nx-menu-btn{margin-left:auto!important;display:inline-flex;align-items:center;justify-content:center;width:46px;height:46px;min-width:46px;border-radius:12px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;padding:0;flex:0 0 auto;opacity:.92}
.nx-menu-btn:hover,.nx-menu-btn:focus-visible{opacity:1;outline:none;box-shadow:0 0 0 3px rgba(127,127,127,.25)}
.nx-menu-btn span{display:block;width:20px;height:2px;background:currentColor;position:relative}
.nx-menu-btn span::before,.nx-menu-btn span::after{content:"";position:absolute;left:0;width:20px;height:2px;background:currentColor}
.nx-menu-btn span::before{top:-6px}.nx-menu-btn span::after{top:6px}
header:has(>.nx-menu-btn),nav:has(>.nx-menu-btn){display:flex!important;flex-direction:row!important;align-items:center!important;gap:clamp(.75rem,2vw,1.5rem);width:100%;position:relative}
header:has(>.nx-menu-btn)>*:first-child,nav:has(>.nx-menu-btn)>*:first-child{margin-right:auto}
.nx-menu-btn{order:99}
header>*:not(.nx-menu-btn),nav.nx-nav>*:not(.nx-menu-btn){min-width:0}
.nx-menu-host{display:flex;align-items:center;gap:clamp(.75rem,2vw,1.5rem);width:100%}
#nx-menu{position:fixed;inset:0;z-index:9999;display:none}
#nx-menu[data-open="true"]{display:block}
#nx-menu .nx-menu-scrim{position:absolute;inset:0;background:rgba(0,0,0,.55);backdrop-filter:blur(4px);opacity:0;transition:opacity .28s ease}
#nx-menu[data-open="true"] .nx-menu-scrim{opacity:1}
#nx-menu .nx-menu-panel{position:absolute;top:0;right:0;height:100%;width:min(24rem,88vw);padding:clamp(1.5rem,4vw,2.5rem);display:flex;flex-direction:column;gap:1.25rem;background:var(--nx-surface,var(--nx-bg,#0f1115));color:var(--nx-text,inherit);box-shadow:-24px 0 60px rgba(0,0,0,.35);transform:translateX(100%);transition:transform .32s cubic-bezier(.22,.61,.36,1);overflow-y:auto}
#nx-menu[data-open="true"] .nx-menu-panel{transform:translateX(0)}
#nx-menu .nx-menu-top{display:flex;align-items:center;justify-content:space-between;gap:1rem}
#nx-menu .nx-menu-title{font:600 .75rem/1 inherit;letter-spacing:.22em;text-transform:uppercase;opacity:.6}
#nx-menu .nx-menu-close{width:44px;height:44px;border-radius:12px;border:1px solid currentColor;background:transparent;color:inherit;font-size:20px;line-height:1;cursor:pointer}
#nx-menu a{display:block;padding:.9rem 0;font:600 clamp(1.35rem,4vw,1.8rem)/1.15 var(--nx-display-font,inherit);color:inherit;text-decoration:none;border-bottom:1px solid rgba(127,127,127,.28)}
#nx-menu a:hover,#nx-menu a:focus-visible{opacity:.7;outline:none}
body:not([data-nx-area]) main>section[data-nx-secondary-area]{display:none!important}
body[data-nx-area] main>section[data-nx-area-hidden="true"]{display:none!important}
.nx-area-back{display:inline-flex;align-items:center;gap:.5rem;margin:clamp(1rem,3vw,2rem) auto 0;padding:.7rem 1.1rem;border:1px solid currentColor;border-radius:999px;background:transparent;color:inherit;font:600 .9rem/1 inherit;cursor:pointer}
@media (max-width:640px){.nx-menu-btn{width:44px;height:44px;min-width:44px}}
</style>`;

const MENU_SCRIPT = `<script id="nx-menu-script">(function(){
var menu=document.getElementById('nx-menu');if(!menu)return;
var panel=menu.querySelector('.nx-menu-panel'),last=null;
function open(){last=document.activeElement;menu.setAttribute('data-open','true');document.body.style.overflow='hidden';var f=panel.querySelector('a,button');if(f)f.focus()}
function close(){menu.removeAttribute('data-open');document.body.style.overflow='';if(last&&last.focus)last.focus()}
document.addEventListener('click',function(e){
  var t=e.target.closest?e.target.closest('[data-nx-menu-toggle]'):null;if(t){e.preventDefault();open();return}
  if(e.target.closest&&e.target.closest('[data-nx-menu-close]')){e.preventDefault();close();return}
  var back=e.target.closest?e.target.closest('.nx-area-back'):null;if(back){e.preventDefault();showArea(null,true);return}
  var link=e.target.closest?e.target.closest('#nx-menu a'):null;
  if(link){var href=link.getAttribute('href')||'';if(href.charAt(0)==='#'){e.preventDefault();close();showArea(href.slice(1),true)}else{close()}}
});
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'&&menu.getAttribute('data-open')==='true'){close();return}
  if(e.key==='Tab'&&menu.getAttribute('data-open')==='true'){
    var f=panel.querySelectorAll('a,button');if(!f.length)return;var a=f[0],b=f[f.length-1];
    if(e.shiftKey&&document.activeElement===a){e.preventDefault();b.focus()}
    else if(!e.shiftKey&&document.activeElement===b){e.preventDefault();a.focus()}
  }
});
function sections(){return Array.prototype.slice.call(document.querySelectorAll('main>section'))}
function showArea(id,push){
  var list=sections();
   if(!id){list.forEach(function(s){s.removeAttribute('data-nx-area-hidden')});document.body.removeAttribute('data-nx-area');
    var b=document.querySelector('.nx-area-back');if(b)b.remove();
    if(push&&history.pushState)history.pushState({},'',location.pathname.replace(/\\/(servicos|depoimentos|contato)\\/?$/,'')||'/');
    window.scrollTo(0,0);return}
  var kindMap={servicos:'services',depoimentos:'testimonials',contato:'contact'};
  var labelMap={servicos:/servi|card[aá]pio|tratamento|planos/i,depoimentos:/depoimento|avalia|testemunho/i,contato:/contato|fale conosco|contact/i};
  var kind=kindMap[id]||id;
  var target=document.getElementById(id)||document.getElementById(kind)||document.querySelector('main>section[data-kind="'+kind+'"]')||document.querySelector('[id^="'+id+'"],[id^="'+kind+'"]');
  if(!target){
    var rx=labelMap[id];var all=sections();
    for(var i=0;i<all.length;i++){var h=all[i].querySelector('h1,h2,h3');if(h&&rx&&rx.test(h.textContent||'')){target=all[i];break}}
  }
  if(!target){return}
  while(target&&target.parentElement&&target.parentElement.tagName!=='MAIN'){target=target.parentElement}
  if(!target)return;
  list.forEach(function(s){if(s===target)s.removeAttribute('data-nx-area-hidden');else s.setAttribute('data-nx-area-hidden','true')});
  document.body.setAttribute('data-nx-area',id);
  if(!document.querySelector('.nx-area-back')){
    var b=document.createElement('button');b.type='button';b.className='nx-area-back';b.textContent='← Voltar ao início';
    var main=document.querySelector('main');if(main){main.appendChild(b);main.style.textAlign=main.style.textAlign||''}
  }
  if(push&&history.pushState)history.pushState({area:id},'','/'+id);
  window.scrollTo(0,0);
}
window.addEventListener('popstate',function(){var m=location.pathname.match(/(servicos|depoimentos|contato)\\/?$/);showArea(m?m[1]:null,false)});
var initial=location.pathname.match(/(servicos|depoimentos|contato)\\/?$/);if(initial)showArea(initial[1],false);
})();</script>`;

/**
 * Aplica a regra global: remove Serviços/Depoimentos/Contato do header,
 * insere o botão ☰ à direita e o painel de navegação com áreas independentes.
 */
export function applyHamburgerNav(html: string): string {
  if (!html || !/<header|<nav/i.test(html)) return html;
  let out = stripPrevious(html);

  // As áreas secundárias continuam no documento, mas ficam fora da apresentação
  // principal e só são reveladas quando escolhidas pelo menu.
  out = out.replace(/<section\b([^>]*)>[\s\S]*?<\/section>/gi, (section, attrs: string) => {
    if (/\bdata-nx-secondary-area\b/i.test(attrs)) return section;
    const id = attrs.match(/\bid\s*=\s*["']([^"']+)["']/i)?.[1] ?? "";
    const kind = attrs.match(/\bdata-kind\s*=\s*["']([^"']+)["']/i)?.[1] ?? "";
    const text = stripTags(section);
    const hit = SECONDARY.find((entry) => {
      const canonical = entry.key === "servicos" ? "services" : entry.key === "depoimentos" ? "testimonials" : "contact";
      return new RegExp(`^(${entry.key}|${canonical})(?:[-_].*)?$`, "i").test(id) || kind.toLowerCase() === canonical || entry.rx.test(text.slice(0, 180));
    });
    return hit ? section.replace(/^<section\b/i, `<section data-nx-secondary-area="${hit.key}"`) : section;
  });

  const headerRx = /<(header|nav)\b[^>]*>[\s\S]*?<\/\1>/i;
  const match = out.match(headerRx);
  if (!match) return html;
  const original = match[0];
  const items: MenuItem[] = [];

  let header = original.replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, (anchor) => {
    const href = anchor.match(/\bhref\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
    const text = stripTags(anchor);
    const hit = SECONDARY.find((entry) => entry.rx.test(text));
    if (!hit || !text) return anchor;
    if (!items.some((item) => item.label === hit.label)) items.push({ label: hit.label, href: href || `#${hit.key}` });
    return "";
  });

  // Garante as três áreas quando existirem no documento.
  for (const entry of SECONDARY) {
    if (items.some((item) => item.label === entry.label)) continue;
    if (sectionExists(entry.key)) items.push({ label: entry.label, href: `#${entry.key}` });
  }

  // REGRA: item de menu só existe se a seção correspondente existir na página.
  // Se o link foi removido do header mas a seção não existe, o link volta ao header
  // (não pode haver aba no ☰ apontando para área inexistente).
  const existing = items.filter((item) => {
    const id = item.href.replace(/^#/, "");
    return id ? sectionExists(id) || SECONDARY.some((e) => e.label === item.label && sectionExists(e.key)) : true;
  });
  if (!existing.length) return html;
  const removed = items.filter((item) => !existing.includes(item));
  if (removed.length) {
    // Recoloca no header os links cujas seções não existem (evita perda de navegação).
    const restore = removed
      .map((item) => `<a href="${item.href}">${item.label}</a>`)
      .join("");
    const closeTagTmp = header.match(/<\/(header|nav)>$/i)?.[0] ?? "</header>";
    header = header.replace(new RegExp(`${closeTagTmp}$`, "i"), `${restore}${closeTagTmp}`);
  }
  items.length = 0;
  items.push(...existing);
  if (!items.length) return html;

  function sectionExists(id: string): boolean {
    const kind = id === "servicos" ? "services" : id === "depoimentos" ? "testimonials" : id === "contato" ? "contact" : id;
    return (
      new RegExp(`id=["'](${id}|${kind})[^"']*["']`, "i").test(out) ||
      new RegExp(`data-kind=["']${kind}["']`, "i").test(out)
    );
  }

  header = header
    .replace(/<div\b[^>]*class=["'][^"']*\bnx-links\b[^"']*["'][^>]*>\s*<\/div>/gi, "")
    .replace(/<(ul|div|nav)\b[^>]*>\s*<\/\1>/gi, "");

  const toggle = `<button type="button" class="nx-menu-btn" data-nx-menu-toggle aria-label="Abrir menu" aria-controls="nx-menu" aria-haspopup="dialog"><span></span></button>`;
  const closeTag = original.match(/<\/(header|nav)>$/i)?.[0] ?? "</header>";
  header = header.replace(new RegExp(`${closeTag}$`, "i"), `${toggle}${closeTag}`);
  header = header.replace(/^<(header|nav)\b/i, `<$1 ${NX_MENU_MARK}`);
  out = out.replace(original, header);

  const links = items
    .map((item) => `<a href="${item.href}">${item.label}</a>`)
    .join("");
  const overlay = `<div id="nx-menu" role="dialog" aria-modal="true" aria-label="Menu de navegação"><div class="nx-menu-scrim" data-nx-menu-close></div><div class="nx-menu-panel"><div class="nx-menu-top"><span class="nx-menu-title">Menu</span><button type="button" class="nx-menu-close" data-nx-menu-close aria-label="Fechar menu">×</button></div><nav aria-label="Áreas do site">${links}</nav></div></div>`;

  const injection = `<!--nx-menu-->${MENU_STYLE}${overlay}${MENU_SCRIPT}<!--/nx-menu-->`;
  return /<\/body>/i.test(out) ? out.replace(/<\/body>/i, `${injection}</body>`) : `${out}${injection}`;
}
