/**
 * NEXORA — REGRA GLOBAL DE NAVEGAÇÃO DOS SITES GERADOS (V45).
 *
 * REGRA NOVA (substitui a regra "tudo dentro do ☰"):
 *  - NENHUMA área essencial fica escondida: Serviços, Produtos, Cardápio,
 *    Galeria, Sobre, Depoimentos, Localização, Contato e Agendamento
 *    permanecem NA PÁGINA e acessíveis pela navegação;
 *  - Desktop: navegação horizontal visível + botão de ação principal;
 *  - Mobile: menu hambúrguer com as mesmas áreas (rolagem até a seção),
 *    mantendo o CTA principal visível no topo.
 *
 * Função pura e idempotente — aplicada no reparo da geração e na publicação.
 */

export const NX_MENU_MARK = 'data-nx-menu="true"';

type MenuItem = { label: string; href: string };

/** Áreas navegáveis conhecidas (ordem de exibição na navegação). */
const AREAS = [
  { key: "servicos", canonical: "services", label: "Serviços", rx: /servi[cç]os?|tratamentos?/i },
  { key: "cardapio", canonical: "menu", label: "Cardápio", rx: /card[aá]pio/i },
  { key: "produtos", canonical: "products", label: "Produtos", rx: /produtos?|cat[aá]logo/i },
  { key: "galeria", canonical: "gallery", label: "Galeria", rx: /galeria|portf[oó]lio/i },
  { key: "sobre", canonical: "about", label: "Sobre", rx: /sobre|quem somos|nossa hist[oó]ria/i },
  { key: "equipe", canonical: "team", label: "Equipe", rx: /equipe|profissionais/i },
  {
    key: "depoimentos",
    canonical: "testimonials",
    label: "Depoimentos",
    rx: /depoimentos?|avalia[cç][oõ]es/i,
  },
  { key: "faq", canonical: "faq", label: "Dúvidas", rx: /perguntas frequentes|d[uú]vidas|faq/i },
  {
    key: "localizacao",
    canonical: "location",
    label: "Localização",
    rx: /localiza[cç][aã]o|onde estamos|endere[cç]o/i,
  },
  { key: "contato", canonical: "contact", label: "Contato", rx: /contatos?|fale conosco|contact/i },
] as const;

/** Remove injeções anteriores (inclusive a regra antiga que escondia seções). */
function stripPrevious(html: string) {
  return html
    .replace(/<!--nx-menu-->[\s\S]*?<!--\/nx-menu-->/gi, "")
    .replace(/<button\b[^>]*data-nx-menu-toggle[^>]*>[\s\S]*?<\/button>/gi, "")
    .replace(/<nav\b[^>]*data-nx-primary-nav[^>]*>[\s\S]*?<\/nav>/gi, "")
    .replace(/\sdata-nx-menu=["']true["']/gi, "")
    .replace(/\sdata-nx-secondary-area=["'][^"']*["']/gi, "")
    .replace(/\sdata-nx-area-hidden=["'][^"']*["']/gi, "");
}

const MENU_STYLE = `<style id="nx-menu-style">
.nx-primary-nav{display:flex;align-items:center;gap:clamp(.9rem,1.8vw,1.6rem);margin-left:auto;font-size:15px}
.nx-primary-nav a{color:inherit;text-decoration:none;opacity:.82;white-space:nowrap}
.nx-primary-nav a:hover,.nx-primary-nav a:focus-visible{opacity:1;outline:none}
.nx-menu-btn{display:none;align-items:center;justify-content:center;width:46px;height:46px;min-width:46px;border-radius:12px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;padding:0;flex:0 0 auto;opacity:.92;order:99;margin-left:.5rem}
.nx-menu-btn:hover,.nx-menu-btn:focus-visible{opacity:1;outline:none;box-shadow:0 0 0 3px rgba(127,127,127,.25)}
.nx-menu-btn span{display:block;width:20px;height:2px;background:currentColor;position:relative}
.nx-menu-btn span::before,.nx-menu-btn span::after{content:"";position:absolute;left:0;width:20px;height:2px;background:currentColor}
.nx-menu-btn span::before{top:-6px}.nx-menu-btn span::after{top:6px}
header:has(.nx-menu-btn),nav:has(.nx-menu-btn){display:flex!important;flex-direction:row!important;align-items:center!important;gap:clamp(.75rem,2vw,1.5rem);width:100%;position:relative}
#nx-menu{position:fixed;inset:0;z-index:9999;display:none}
#nx-menu[data-open="true"]{display:block}
#nx-menu .nx-menu-scrim{position:absolute;inset:0;background:rgba(0,0,0,.55);backdrop-filter:blur(4px)}
#nx-menu .nx-menu-panel{position:absolute;top:0;right:0;height:100%;width:min(24rem,88vw);padding:clamp(1.5rem,4vw,2.5rem);display:flex;flex-direction:column;gap:1rem;background:var(--nx-surface,var(--nx-bg,#0f1115));color:var(--nx-text,inherit);box-shadow:-24px 0 60px rgba(0,0,0,.35);transform:translateX(100%);transition:transform .3s cubic-bezier(.22,.61,.36,1);overflow-y:auto}
#nx-menu[data-open="true"] .nx-menu-panel{transform:translateX(0)}
#nx-menu .nx-menu-top{display:flex;align-items:center;justify-content:space-between;gap:1rem}
#nx-menu .nx-menu-title{font:600 .75rem/1 inherit;letter-spacing:.22em;text-transform:uppercase;opacity:.6}
#nx-menu .nx-menu-close{width:44px;height:44px;border-radius:12px;border:1px solid currentColor;background:transparent;color:inherit;font-size:20px;line-height:1;cursor:pointer}
#nx-menu a{display:block;padding:.85rem 0;font:600 clamp(1.15rem,4vw,1.5rem)/1.15 var(--nx-display-font,inherit);color:inherit;text-decoration:none;border-bottom:1px solid rgba(127,127,127,.28)}
#nx-menu a:hover,#nx-menu a:focus-visible{opacity:.7;outline:none}
@media(max-width:960px){.nx-primary-nav{display:none}.nx-menu-btn{display:inline-flex}}
</style>`;

const MENU_SCRIPT = `<script id="nx-menu-script">(function(){
var menu=document.getElementById('nx-menu');if(!menu)return;
var panel=menu.querySelector('.nx-menu-panel'),last=null;
function mark(v){var b=document.querySelectorAll('[data-nx-menu-toggle]');for(var i=0;i<b.length;i++)b[i].setAttribute('aria-expanded',v?'true':'false')}
function open(){last=document.activeElement;menu.setAttribute('data-open','true');mark(true);document.body.style.overflow='hidden';var f=panel.querySelector('a,button');if(f)f.focus()}
function close(){menu.removeAttribute('data-open');mark(false);document.body.style.overflow='';if(last&&last.focus)last.focus()}
document.addEventListener('click',function(e){
  var t=e.target.closest?e.target.closest('[data-nx-menu-toggle]'):null;if(t){e.preventDefault();open();return}
  if(e.target.closest&&e.target.closest('[data-nx-menu-close]')){e.preventDefault();close();return}
  var link=e.target.closest?e.target.closest('#nx-menu a'):null;
  if(link){var href=link.getAttribute('href')||'';close();
    /* Links de página (#/slug) são tratados pelo roteador do site; aqui só fechamos o menu. */
    if(href.indexOf('#/')===0)return;
    if(href.charAt(0)==='#'&&href.length>1){var el=document.getElementById(href.slice(1));if(el){e.preventDefault();el.scrollIntoView({behavior:'smooth',block:'start'})}}}
});
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'&&menu.getAttribute('data-open')==='true'){close();return}
  if(e.key==='Tab'&&menu.getAttribute('data-open')==='true'){
    var f=panel.querySelectorAll('a,button');if(!f.length)return;var a=f[0],b=f[f.length-1];
    if(e.shiftKey&&document.activeElement===a){e.preventDefault();b.focus()}
    else if(!e.shiftKey&&document.activeElement===b){e.preventDefault();a.focus()}
  }
});
})();</script>`;

const stripTags = (value: string) =>
  value
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Aplica a navegação completa: links visíveis no desktop, hambúrguer no mobile,
 * sem esconder nenhuma seção da página.
 */
export function applySiteNavigation(html: string): string {
  if (!html || !/<header|<nav/i.test(html)) return html;
  const out0 = stripPrevious(html);

  const headerRx = /<(header|nav)\b[^>]*>[\s\S]*?<\/\1>/i;
  const match = out0.match(headerRx);
  if (!match) return html;
  const original = match[0];

  const sectionExists = (key: string, canonical: string): boolean =>
    new RegExp(`id=["'](${key}|${canonical})(?:[-_][^"']*)?["']`, "i").test(out0) ||
    new RegExp(`data-section=["']${canonical}["']`, "i").test(out0) ||
    new RegExp(`data-kind=["']${canonical}["']`, "i").test(out0);

  const items: MenuItem[] = [];
  for (const area of AREAS) {
    if (!sectionExists(area.key, area.canonical)) continue;
    if (items.some((i) => i.label === area.label)) continue;
    items.push({ label: area.label, href: `#${area.key}` });
  }
  // Links já existentes no header que apontam para outras áreas continuam válidos.
  const anchorRx = /<a\b[^>]*href\s*=\s*["'](#[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = anchorRx.exec(original))) {
    const href = m[1];
    const label = stripTags(m[2]);
    if (!label || label.length > 22) continue;
    if (/\bnx-btn\b/.test(m[0])) continue;
    if (items.some((i) => i.href === href || i.label.toLowerCase() === label.toLowerCase()))
      continue;
    if (!AREAS.some((a) => a.rx.test(label))) continue;
    items.push({ label, href });
  }
  if (!items.length) return html;

  // O header perde os links soltos duplicados e recebe uma navegação canônica.
  let header = original
    .replace(/<div\b[^>]*class=["'][^"']*\bnx-links\b[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, "")
    .replace(/<(ul|div|nav)\b[^>]*>\s*<\/\1>/gi, "");

  const nav = `<nav class="nx-primary-nav" data-nx-primary-nav aria-label="Navegação principal">${items
    .map((item) => `<a href="${item.href}">${item.label}</a>`)
    .join("")}</nav>`;
  const toggle = `<button type="button" class="nx-menu-btn nav-toggle" data-nx-menu-toggle aria-label="Abrir menu" aria-controls="nx-menu" aria-haspopup="dialog" aria-expanded="false"><span></span></button>`;
  const closeTag = original.match(/<\/(header|nav)>$/i)?.[0] ?? "</header>";

  // A navegação entra antes do CTA principal, que permanece sempre visível.
  const ctaRx = /<a\b[^>]*class=["'][^"']*\bnx-btn\b[^"']*["'][\s\S]*?<\/a>/i;
  if (ctaRx.test(header)) header = header.replace(ctaRx, (cta) => `${nav}${cta}`);
  else header = header.replace(new RegExp(`${closeTag}$`, "i"), `${nav}${closeTag}`);
  header = header.replace(new RegExp(`${closeTag}$`, "i"), `${toggle}${closeTag}`);
  header = header.replace(/^<(header|nav)\b/i, `<$1 ${NX_MENU_MARK}`);

  let out = out0.replace(original, header);

  const links = items.map((item) => `<a href="${item.href}">${item.label}</a>`).join("");
  const overlay = `<div id="nx-menu" role="dialog" aria-modal="true" aria-label="Menu de navegação"><div class="nx-menu-scrim" data-nx-menu-close></div><div class="nx-menu-panel"><div class="nx-menu-top"><span class="nx-menu-title">Menu</span><button type="button" class="nx-menu-close" data-nx-menu-close aria-label="Fechar menu">×</button></div><nav aria-label="Áreas do site">${links}</nav></div></div>`;
  const injection = `<!--nx-menu-->${MENU_STYLE}${overlay}${MENU_SCRIPT}<!--/nx-menu-->`;
  out = /<\/body>/i.test(out)
    ? out.replace(/<\/body>/i, `${injection}</body>`)
    : `${out}${injection}`;
  return out;
}

/** Compatibilidade com chamadas existentes. */
export const applyHamburgerNav = applySiteNavigation;
