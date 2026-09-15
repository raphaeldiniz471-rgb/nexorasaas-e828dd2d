/**
 * NEXORA — COMPORTAMENTO REAL DOS SITES GERADOS.
 *
 * Aqui vive o COMPORTAMENTO (não a aparência) das funcionalidades: galeria com
 * lightbox, formulário com estados reais de envio, roteamento entre páginas e
 * mapa. Cada bloco só entra no HTML quando a funcionalidade existe de fato na
 * página — nada é injetado "por precaução".
 */

export type InteractionNeeds = {
  lightbox: boolean;
  form: boolean;
  pages: boolean;
};

export const interactionCss = (n: InteractionNeeds): string => {
  const parts: string[] = [];
  if (n.lightbox)
    parts.push(`
.gal-open{display:block;width:100%;padding:0;border:0;background:none;cursor:zoom-in}
#nx-lb{position:fixed;inset:0;z-index:9998;display:none;background:rgba(0,0,0,.9);align-items:center;justify-content:center;padding:clamp(1rem,4vw,3rem)}
#nx-lb[data-open="true"]{display:flex}
#nx-lb img{max-width:100%;max-height:82vh;width:auto;border-radius:var(--radius,8px)}
#nx-lb .nx-lb-close,#nx-lb .nx-lb-nav{position:absolute;min-width:48px;min-height:48px;border-radius:999px;border:1px solid rgba(255,255,255,.5);background:rgba(0,0,0,.45);color:#fff;font-size:20px;line-height:1;cursor:pointer}
#nx-lb .nx-lb-close{top:1rem;right:1rem}
#nx-lb .nx-lb-prev{left:1rem;top:50%;transform:translateY(-50%)}
#nx-lb .nx-lb-next{right:1rem;top:50%;transform:translateY(-50%)}`);
  if (n.form)
    parts.push(`
.nx-form{display:grid;gap:.9rem;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-lg);padding:clamp(1.25rem,3vw,2rem)}
.nx-form .fld{display:grid;gap:.35rem}
.nx-form label{font-size:.85rem;color:var(--muted);font-weight:600}
.nx-form input,.nx-form textarea{width:100%;min-height:48px;padding:.8rem .9rem;border:1px solid var(--border);border-radius:var(--radius-sm,8px);background:var(--bg);color:var(--text);font:inherit;font-size:1rem}
.nx-form textarea{min-height:120px;resize:vertical}
.nx-form input:focus-visible,.nx-form textarea:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.nx-form .hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.nx-form button[type="submit"]{width:100%}
.nx-form [data-nexora-status]{margin:0;font-size:.92rem;font-weight:600;min-height:1.2em}
.nx-form [data-state="error"]{color:#dc2626}
.nx-form [data-state="ok"]{color:#16a34a}
.nx-form-grid{display:grid;gap:calc(var(--gap)*1.1);grid-template-columns:1fr 1fr;align-items:start}
@media (max-width:860px){.nx-form-grid{grid-template-columns:1fr}}`);
  if (n.pages)
    parts.push(`
[data-page]{display:none}
[data-page][data-active="true"]{display:block}
.nx-pages{display:flex;flex-wrap:wrap;gap:1rem;list-style:none;margin:0;padding:0}
.nx-pages a[aria-current="page"]{color:var(--text);font-weight:700}`);
  parts.push(`
.nx-map{border:0;width:100%;height:clamp(240px,38vw,420px);border-radius:var(--radius,8px);display:block}
.nx-map-link{display:inline-flex;align-items:center;min-height:48px;color:var(--accent);font-weight:600;text-decoration:none}
.nx-map-link:hover{text-decoration:underline}`);
  return parts.length ? `<style id="nx-behavior-style">${parts.join("\n")}</style>` : "";
};

const LIGHTBOX_JS = `(function(){
var opens=[].slice.call(document.querySelectorAll('[data-lightbox]'));if(!opens.length)return;
var box=document.createElement('div');box.id='nx-lb';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Imagem ampliada');
box.innerHTML='<button type="button" class="nx-lb-close" aria-label="Fechar">&times;</button><button type="button" class="nx-lb-nav nx-lb-prev" aria-label="Imagem anterior">&#8249;</button><img alt=""><button type="button" class="nx-lb-nav nx-lb-next" aria-label="Próxima imagem">&#8250;</button>';
document.body.appendChild(box);var pic=box.querySelector('img'),i=0,prev=null;
function show(k){i=(k+opens.length)%opens.length;var src=opens[i].getAttribute('data-lightbox')||'';var alt=opens[i].getAttribute('data-lightbox-alt')||'';pic.setAttribute('src',src);pic.setAttribute('alt',alt)}
function open(k){prev=document.activeElement;show(k);box.setAttribute('data-open','true');document.body.style.overflow='hidden';box.querySelector('.nx-lb-close').focus()}
function close(){box.removeAttribute('data-open');document.body.style.overflow='';if(prev&&prev.focus)prev.focus()}
opens.forEach(function(el,k){el.addEventListener('click',function(e){e.preventDefault();open(k)})});
box.addEventListener('click',function(e){var t=e.target;if(t===box||t.classList.contains('nx-lb-close'))return close();if(t.classList.contains('nx-lb-prev'))return show(i-1);if(t.classList.contains('nx-lb-next'))return show(i+1)});
document.addEventListener('keydown',function(e){if(box.getAttribute('data-open')!=='true')return;if(e.key==='Escape')close();if(e.key==='ArrowLeft')show(i-1);if(e.key==='ArrowRight')show(i+1)});
})();`;

/**
 * Envio real. O destino é o endpoint público da Nexora, identificado pelo slug
 * publicado. Sem site publicado ainda não existe destino: o formulário diz a
 * verdade em vez de simular sucesso.
 */
const FORM_JS = `(function(){
var forms=[].slice.call(document.querySelectorAll('form[data-nexora-lead-form]'));if(!forms.length)return;
var meta=document.querySelector('meta[name="nexora-site-slug"]');
var slug=meta?(meta.getAttribute('content')||''):'';
if(!slug){var m=location.pathname.match(/^\\/s\\/([a-z0-9][a-z0-9-]{2,40})/);if(m)slug=m[1];}
var host=(location.protocol==='http:'||location.protocol==='https:')?'':'https://mynexora.org';
forms.forEach(function(f){
  var st=f.querySelector('[data-nexora-status]');
  f.addEventListener('submit',function(e){
    e.preventDefault();
    var fd=new FormData(f);
    var g=function(k){var v=fd.get(k);return typeof v==='string'?v.trim():''};
    var set=function(s,txt){if(st){st.setAttribute('data-state',s);st.textContent=txt}};
    if(g('website')){return}
    if(!g('name')){set('error','Informe seu nome.');return}
    if(!g('email')&&!g('phone')){set('error','Informe e-mail ou telefone para retornarmos.');return}
    if(!slug){set('error','O envio é ativado quando o site for publicado.');return}
    var btn=f.querySelector('[type="submit"]'),old=btn?btn.textContent:'';
    if(btn){btn.disabled=true;btn.textContent='Enviando…'}
    set('','Enviando…');
    fetch(host+'/api/public/site-leads',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({slug:slug,name:g('name'),email:g('email'),phone:g('phone'),message:g('message'),website:'',pageUrl:location.href})})
      .then(function(r){if(!r.ok)throw new Error(String(r.status));f.reset();set('ok','Mensagem enviada. Vamos responder em breve.')})
      .catch(function(){set('error','Não foi possível enviar agora. Tente novamente ou fale pelo WhatsApp.')})
      .finally(function(){if(btn){btn.disabled=false;btn.textContent=old}});
  });
});
})();`;

/** Roteamento entre páginas reais do mesmo site (cada página tem slug e título). */
const PAGES_JS = `(function(){
var pages=[].slice.call(document.querySelectorAll('[data-page]'));if(pages.length<2)return;
var titles={};pages.forEach(function(p){titles[p.getAttribute('data-page')]={t:p.getAttribute('data-page-title')||document.title,d:p.getAttribute('data-page-desc')||''}});
var descEl=document.querySelector('meta[name="description"]');
function activate(slug,scroll){
  var found=false;
  pages.forEach(function(p){var on=p.getAttribute('data-page')===slug;if(on)found=true;if(on)p.setAttribute('data-active','true');else p.removeAttribute('data-active')});
  if(!found){pages.forEach(function(p,i){if(i===0)p.setAttribute('data-active','true');else p.removeAttribute('data-active')});slug=pages[0].getAttribute('data-page')}
  var meta=titles[slug];if(meta){document.title=meta.t;if(descEl&&meta.d)descEl.setAttribute('content',meta.d)}
  [].slice.call(document.querySelectorAll('a[href^="#/"]')).forEach(function(a){
    if(a.getAttribute('href')==='#/'+slug)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  if(scroll)window.scrollTo({top:0,behavior:'smooth'});
  return slug;
}
function fromHash(){var h=location.hash||'';return h.indexOf('#/')===0?h.slice(2):''}
activate(fromHash()||pages[0].getAttribute('data-page'),false);
window.addEventListener('hashchange',function(){
  var h=location.hash||'';
  if(h.indexOf('#/')===0){activate(h.slice(2),true);return}
  if(h.length>1){var el=document.getElementById(h.slice(1));if(el){var host=el.closest('[data-page]');if(host&&host.getAttribute('data-active')!=='true'){activate(host.getAttribute('data-page'),false)}el.scrollIntoView({behavior:'smooth',block:'start'})}}
});
document.addEventListener('click',function(e){
  var a=e.target.closest?e.target.closest('a[href^="#"]'):null;if(!a)return;
  var href=a.getAttribute('href')||'';
  if(href.indexOf('#/')===0){e.preventDefault();if(location.hash===href)activate(href.slice(2),true);else location.hash=href;return}
  if(href.length<2)return;
  var el=document.getElementById(href.slice(1));if(!el)return;
  var host=el.closest('[data-page]');
  if(host&&host.getAttribute('data-active')!=='true'){e.preventDefault();activate(host.getAttribute('data-page'),false);el.scrollIntoView({behavior:'smooth',block:'start'})}
});
})();`;

export const interactionScript = (n: InteractionNeeds): string => {
  const parts: string[] = [];
  if (n.pages) parts.push(PAGES_JS);
  if (n.lightbox) parts.push(LIGHTBOX_JS);
  if (n.form) parts.push(FORM_JS);
  return parts.length ? `<script id="nx-behavior-script">${parts.join("\n")}</script>` : "";
};

/**
 * Mapa REAL a partir do endereço informado. Sem chave de API: usa o embed
 * público do OpenStreetMap e um link direto para o Google Maps. Quando não há
 * endereço, nada é desenhado (nenhum mapa falso).
 */
export function mapEmbed(address: string, label: string): string {
  const query = address.trim();
  if (query.length < 6) return "";
  const enc = encodeURIComponent(query);
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  // O mapa é geocodificado pelo próprio endereço informado (sem coordenadas inventadas).
  return `<div class="nx-map-wrap"><iframe class="nx-map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Mapa de ${esc(label || query)}" src="https://maps.google.com/maps?q=${enc}&amp;z=16&amp;output=embed"></iframe><a class="nx-map-link" href="https://www.google.com/maps/search/?api=1&amp;query=${enc}" target="_blank" rel="noopener">Abrir rota no mapa</a></div>`;

}
