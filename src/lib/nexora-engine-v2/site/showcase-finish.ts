/**
 * VITRINE RICA DE SITE — acabamento, movimento e execução (puro).
 * Camada única sobre as classes de `showcase-render.ts`: só aparência e interação. Preços, nomes e contatos
 * continuam vindo do HTML montado a partir do pedido; sem JavaScript a página mostra tudo (nada fica oculto).
 */

/** Cor de destaque escrita pelo dono (#rrggbb) e a cor de texto legível sobre ela. */
export function accentOf(hex: string | null): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!m) return "";
  const n = parseInt(m[1] ?? "", 16);
  const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return `--acc:#${(m[1] ?? "").toLowerCase()};--acc-fg:${lum > 0.55 ? "#14110a" : "#ffffff"}`;
}

/** Acabamento (sem movimento): vidro, profundidade, seletor e estados de foco. */
export const SHOWCASE_FINISH_CSS = `
.nx-sc{--glow:color-mix(in oklab,var(--acc) 42%,transparent);--glass:color-mix(in oklab,var(--bg) 74%,transparent);--ease:cubic-bezier(.2,.7,.2,1)}
.nx-sc.is-dark{background:radial-gradient(60rem 40rem at 88% -8%,color-mix(in oklab,var(--acc) 15%,transparent),transparent 62%),radial-gradient(48rem 34rem at -12% 38%,color-mix(in oklab,var(--acc) 8%,transparent),transparent 62%),var(--bg)}
.nx-sc :focus-visible{outline:2px solid var(--acc);outline-offset:3px;border-radius:8px}
.nx-sc-head{background:var(--glass);backdrop-filter:blur(16px) saturate(1.4)}
.nx-sc-head nav a{position:relative;transition:color .25s}
.nx-sc-head nav a::after{content:"";position:absolute;left:0;right:0;bottom:8px;height:2px;border-radius:2px;background:var(--acc);transform:scaleX(0);transform-origin:left;transition:transform .4s var(--ease)}
.nx-sc-head nav a:hover,.nx-sc-head nav a[aria-current]{color:var(--fg)}
.nx-sc-head nav a:hover::after,.nx-sc-head nav a[aria-current]::after{transform:scaleX(1)}
.nx-sc-hero{overflow:hidden}.nx-sc-hero h1{letter-spacing:-.025em}
.nx-sc-hero.has-img::after{background:linear-gradient(180deg,rgba(0,0,0,.2),rgba(0,0,0,.45) 45%,rgba(0,0,0,.86))}
.nx-sc-listhead{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:1rem 2rem;margin-bottom:clamp(1.5rem,4vw,3rem)}.nx-sc-listhead h2{margin:0}
.nx-sc-toggle{position:relative;display:inline-grid;grid-template-columns:1fr 1fr;padding:4px;border:1px solid var(--line);border-radius:999px;background:var(--card);backdrop-filter:blur(12px)}
.nx-sc-toggle[hidden],.nx-sc-price[hidden]{display:none}
.nx-sc-toggle::before{content:"";position:absolute;top:4px;bottom:4px;left:4px;width:calc(50% - 4px);border-radius:999px;background:var(--acc);box-shadow:0 8px 24px -10px var(--glow);transition:transform .5s var(--ease)}
.nx-sc-toggle[data-pos="1"]::before{transform:translateX(100%)}
.nx-sc-toggle button{position:relative;z-index:1;min-height:44px;padding:0 1.4rem;border:0;border-radius:999px;background:none;color:var(--mut);font:inherit;font-weight:700;cursor:pointer;transition:color .3s}
.nx-sc-toggle button[aria-pressed="true"]{color:var(--acc-fg)}
.nx-sc-item{position:relative;transition:transform .5s var(--ease),box-shadow .5s var(--ease),border-color .5s}
.nx-sc.is-dark .nx-sc-item{background:linear-gradient(145deg,rgba(255,255,255,.08),rgba(255,255,255,.02));backdrop-filter:blur(18px)}
.nx-sc-media{position:relative}.nx-sc-media::after{content:"";position:absolute;inset:0;background:linear-gradient(200deg,transparent 55%,rgba(0,0,0,.28));pointer-events:none}
.nx-sc-media img{transition:transform 1.4s var(--ease)}
.nx-sc-price{background:color-mix(in oklab,var(--acc) 7%,transparent);border-color:color-mix(in oklab,var(--acc) 28%,var(--line))}.nx-sc-price strong{font-variant-numeric:tabular-nums}
.nx-sc-btn{position:relative;overflow:hidden;transition:transform .35s var(--ease),box-shadow .35s var(--ease),background-color .3s}
.nx-sc-btn::before{content:"";position:absolute;top:0;bottom:0;left:-60%;width:40%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.45),transparent);transform:skewX(-18deg);transition:left .7s var(--ease);pointer-events:none}
.nx-sc-btn:active{transform:scale(.97)}
@media(hover:hover){.nx-sc .nx-sc-item[data-item]:hover{transform:translateY(-6px);border-color:color-mix(in oklab,var(--acc) 45%,var(--line));box-shadow:0 40px 90px -50px var(--glow)}
.nx-sc-item:hover .nx-sc-media img{transform:scale(1.06)}
.nx-sc-btn:hover{transform:translateY(-2px);box-shadow:0 16px 36px -16px var(--glow)}.nx-sc-btn:hover::before{left:120%}}`;

/** Movimento: só para quem não pediu redução de movimento; a entrada por rolagem depende da classe posta pelo script. */
export const SHOWCASE_MOTION_CSS = `
@media(prefers-reduced-motion:no-preference){
@keyframes nx-sc-rise{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:translateY(0)}}
@keyframes nx-sc-zoom{from{transform:scale(1.14)}to{transform:scale(1)}}
@keyframes nx-sc-swap{from{opacity:0;transform:translateY(12px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes nx-sc-grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes nx-sc-drift{to{transform:translateY(-56px);opacity:.25}}
.nx-sc-cover{animation:nx-sc-zoom 2.6s var(--ease) both}
.nx-sc-hero h1,.nx-sc-hero p,.nx-sc-hero .nx-sc-actions{animation:nx-sc-rise 1s var(--ease) both}
.nx-sc-hero p{animation-delay:.14s}.nx-sc-hero .nx-sc-actions{animation-delay:.28s}
.nx-sc-price.is-swap{animation:nx-sc-swap .5s var(--ease) both}
.nx-sc-js [data-reveal]{opacity:0;transform:translateY(36px);transition:opacity .9s var(--ease),transform .9s var(--ease),box-shadow .5s var(--ease),border-color .5s}
.nx-sc-js [data-reveal].is-in{opacity:1;transform:translateY(0)}
.nx-sc-js .nx-sc-item[data-reveal] .nx-sc-media{clip-path:inset(0 0 100% 0 round 16px);transition:clip-path 1.2s var(--ease) .12s}
.nx-sc-js .nx-sc-item.is-in .nx-sc-media{clip-path:inset(0 0 0 0 round 16px)}
.nx-sc-js .nx-sc-item[data-reveal] .nx-sc-badges li{opacity:0;transform:translateY(10px);transition:opacity .5s var(--ease),transform .5s var(--ease);transition-delay:calc(.3s + var(--i,0)*45ms)}
.nx-sc-js .nx-sc-item.is-in .nx-sc-badges li{opacity:1;transform:translateY(0)}
@supports (animation-timeline:scroll()){
.nx-sc-head::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;background:var(--acc);transform-origin:left;animation:nx-sc-grow linear both;animation-timeline:scroll(root)}
.nx-sc-hero .nx-sc-wrap{animation:nx-sc-drift linear both;animation-timeline:scroll(root);animation-range:0 90vh}}
}`;

/** Execução no navegador: seletor de modalidade, mensagem do contato com imóvel + valor, entrada por rolagem e item ativo no menu. */
export const SHOWCASE_RUNTIME = `(function(){
var d=document,b=d.body,M={rent:"Aluguel",sale:"Compra"};
function q(s,r){return Array.prototype.slice.call((r||d).querySelectorAll(s))}
var tg=d.querySelector(".nx-sc-toggle"),bs=tg?q("button[data-mode-set]",tg):[];
function setMode(m,anim){
if(!M[m])return;
b.setAttribute("data-mode-active",m);
bs.forEach(function(x,i){var on=x.getAttribute("data-mode-set")===m;x.setAttribute("aria-pressed",String(on));if(on)tg.setAttribute("data-pos",String(i))});
q(".nx-sc-item").forEach(function(it){
var act=null;
q(".nx-sc-prices[data-modes] .nx-sc-price",it).forEach(function(p){
var k=p.getAttribute("data-mode");if(!M[k])return;
var on=k===m;p.hidden=!on;
if(on){act=p;if(anim){p.classList.remove("is-swap");void p.offsetWidth;p.classList.add("is-swap")}}
});
if(!act)return;
q("a[data-msg]",it).forEach(function(a){
var t=a.getAttribute("data-msg")+" \\u2014 "+M[m]+" "+act.getAttribute("data-text"),h=a.getAttribute("href")||"";
if(h.indexOf("?text=")>0)a.setAttribute("href",h.split("?")[0]+"?text="+encodeURIComponent(t));
else if(h.indexOf("mailto:")===0)a.setAttribute("href",h.split("?")[0]+"?subject="+encodeURIComponent(t));
});
});
}
if(tg&&bs.length===2){
tg.hidden=false;
tg.addEventListener("click",function(e){var t=e.target&&e.target.closest?e.target.closest("[data-mode-set]"):null;if(t)setMode(t.getAttribute("data-mode-set"),true)});
setMode(bs[0].getAttribute("data-mode-set"),false);
}
if(!("IntersectionObserver" in window))return;
var still=b.getAttribute("data-motion")==="off"||(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
if(!still){
b.classList.add("nx-sc-js");
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("is-in");io.unobserve(e.target)}})},{threshold:.08,rootMargin:"0px 0px -6% 0px"});
q("[data-reveal]").forEach(function(x){io.observe(x)});
}
var links=q(".nx-sc-head nav a");
var spy=new IntersectionObserver(function(es){es.forEach(function(e){if(!e.isIntersecting)return;links.forEach(function(a){if(a.getAttribute("href")==="#"+e.target.id)a.setAttribute("aria-current","true");else a.removeAttribute("aria-current")})})},{rootMargin:"-45% 0px -50% 0px"});
q(".nx-sc-item,[data-spy]").forEach(function(x){spy.observe(x)});
})();`;
