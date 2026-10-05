/**
 * NEXORA ENGINE V2 — arquétipos de aplicação (loja, SaaS, marketplace, app de mídia).
 * Gera SPA autocontida (HTML+JS), estado local persistente (localStorage) e itens
 * vindos SÓ do prompt. Sem itens reais → pergunta ao cliente. Nunca inventa dados.
 */
export type AppKind = "store" | "saas" | "marketplace" | "media";
export type AppItem = { name: string; price: string | null; description: string | null; image?: string | null };
export type AppCloud = { url: string; key: string; app: string };
export type AppInput = { kind: AppKind; brand: string; items: AppItem[]; wa: string; cloud?: AppCloud | null };

export function detectAppKind(prompt: string): AppKind | null {
  const p = prompt.toLowerCase();
  if (/\bmarketplace|marketing\s*place|multi-?vendedor|v[aá]rios\s+vendedores|lojistas\b/.test(p)) return "marketplace";
  if (/\b(streaming|player|m[uú]sicas?|playlists?|podcasts?|faixas|epis[oó]dios)\b/.test(p)) return "media";
  if (/\b(saas|painel|dashboard|assinatura|sistema\s+de\s+gest[aã]o|crm)\b/.test(p)) return "saas";
  if (/\b(loja\s+virtual|e-?commerce|loja\s+online)\b/.test(p)) return "store";
  return null;
}

/** Fallback literal: "Produtos|Planos|Faixas|Episódios: A R$ 1; B; C." — só o que o cliente escreveu. */
export function pickListItems(prompt: string): AppItem[] {
  const m = prompt.match(/(?:produtos|planos|faixas|m[uú]sicas|epis[oó]dios|v[ií]deos|itens)\s*:\s*([^\n]+)/i);
  if (!m) return [];
  return m[1].replace(/\.\s*$/, "").split(/;|\n/).map((x) => x.trim()).filter((x) => x.length > 1).slice(0, 60).map((x) => {
    const pm = x.match(/R\$\s*[\d.,]+/);
    return { name: x.replace(/R\$\s*[\d.,]+/, "").replace(/[\s\-–:]+$/, "").trim(), price: pm ? pm[0] : null, description: null };
  }).filter((x) => x.name);
}

export function appQuestions(kind: AppKind, items: AppItem[]): string[] {
  if (items.length) return [];
  return [{
    store: "Quais produtos a loja vende? Informe nome e preço de cada um.",
    marketplace: "Quais produtos iniciais e de quais vendedores? (ex.: Tênis R$ 200 — Loja X)",
    saas: "Quais planos/recursos o sistema terá? Informe nome e preço de cada plano.",
    media: "Quais faixas, episódios ou vídeos o app deve listar?",
  }[kind]];
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const CSS = `*{box-sizing:border-box}body{margin:0;font-family:"Manrope",system-ui,sans-serif;background:#0d0f14;color:#eef1f6}
button,input,select{font:inherit}button{cursor:pointer;min-height:44px;border:0;border-radius:8px;padding:0 1rem;background:#22c55e;color:#06210f;font-weight:700}
button.ghost{background:transparent;color:inherit;border:1px solid #2b3240}
.app{display:grid;grid-template-columns:1fr;min-height:100vh}.side{display:flex;gap:.5rem;padding:.75rem;background:#12151c;overflow-x:auto;position:sticky;top:0;z-index:5}
.side b{margin-right:auto;font-size:1.1rem;align-self:center}.side button{background:transparent;color:#cfd6e2}.side button[aria-current=true]{background:#1e2430;color:#fff}
main{padding:1rem 1rem 6rem}h1{font-size:clamp(1.4rem,3vw,2rem)}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:1rem}
.card{background:#161a23;border:1px solid #232937;border-radius:12px;padding:1rem;display:grid;gap:.5rem;min-width:0}.muted{color:#93a0b4;font-size:.9rem}
.bar{display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:1rem}.bar input,.bar select,form input{flex:1;min-height:44px;padding:0 .75rem;border-radius:8px;border:1px solid #2b3240;background:#0d0f14;color:inherit}
.kpi{font-size:1.6rem;font-weight:800}.player{position:fixed;left:0;right:0;bottom:0;background:#12151c;border-top:1px solid #232937;padding:.75rem 1rem;display:flex;gap:1rem;align-items:center}
table{width:100%;border-collapse:collapse}td,th{padding:.6rem;border-bottom:1px solid #232937;text-align:left}.empty{padding:2rem;text-align:center;color:#93a0b4}
@media(min-width:900px){.app{grid-template-columns:240px 1fr}.side{flex-direction:column;height:100vh}.side b{margin:0 0 1rem}}`;

const VIEWS: Record<AppKind, Array<[string, string]>> = {
  store: [["catalogo", "Catálogo"], ["carrinho", "Carrinho"], ["pedidos", "Meus pedidos"]],
  marketplace: [["catalogo", "Comprar"], ["carrinho", "Carrinho"], ["vender", "Painel do vendedor"], ["pedidos", "Pedidos"]],
  saas: [["painel", "Painel"], ["registros", "Registros"], ["planos", "Planos"], ["conta", "Conta"]],
  media: [["inicio", "Início"], ["busca", "Buscar"], ["biblioteca", "Biblioteca"]],
};

/** Runtime JS: estado único persistido; cada view é uma função pura do estado. */
const RUNTIME = `(function(){var D=JSON.parse(document.getElementById("nx-data").textContent),K="nx_app_"+D.brand,S=Object.assign({view:D.views[0][0],cart:[],orders:[],items:D.items.slice(),records:[],favs:[],queue:[],now:-1,q:"",user:null,plan:null},JSON.parse(localStorage.getItem(K)||"{}"));S.role=null;S.adm=null;
var C=null,T=0,PK=["cart","orders","records","favs","plan"];function save(){localStorage.setItem(K,JSON.stringify(S));if(C&&C.u){clearTimeout(T);T=setTimeout(function(){var st={};PK.forEach(function(k){st[k]=S[k]});C.sb.from("nx_app_state").upsert({app_id:D.cloud.app,user_id:C.u,state:st,updated_at:new Date().toISOString()}).then(function(x){if(x.error)console.warn(x.error.message)})},400)}}\nfunction cloudLoad(){if(!C||!C.u)return;C.sb.from("nx_app_state").select("state").eq("app_id",D.cloud.app).maybeSingle().then(function(x){if(x.data&&x.data.state)Object.assign(S,x.data.state);r()});C.sb.from("nx_app_roles").select("role").eq("app_id",D.cloud.app).eq("user_id",C.u).maybeSingle().then(function(x){S.role=x.data?x.data.role:null;r()})}\nfunction admLoad(){if(!C||!S.role)return;Promise.all([C.sb.from("nx_app_state").select("user_id,state").eq("app_id",D.cloud.app),C.sb.from("nx_app_listings").select("id,name,price,seller").eq("app_id",D.cloud.app).order("created_at",{ascending:false})]).then(function(x){var o=[];(x[0].data||[]).forEach(function(u){(u.state&&u.state.orders||[]).forEach(function(q){o.push(q)})});S.adm={orders:o,users:(x[0].data||[]).length,listings:x[1].data||[]};r()})}\nif(D.cloud){import("https://esm.sh/@supabase/supabase-js@2").then(function(m){C={sb:m.createClient(D.cloud.url,D.cloud.key,{auth:{storageKey:"nx_auth_"+D.cloud.app}})};C.sb.auth.getSession().then(function(x){var s=x.data.session;if(s){C.u=s.user.id;S.user=s.user.email;cloudLoad()}else{S.user=null;r()}});C.sb.from("nx_app_listings").select("id,name,price,seller,user_id").eq("app_id",D.cloud.app).order("created_at",{ascending:false}).limit(200).then(function(x){(x.data||[]).forEach(function(l){S.items.push({id:l.id,name:l.name,price:l.price,description:null,seller:l.seller,own:C.u===l.user_id})});r()})})}function e(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function num(p){var m=String(p||"").replace(/\\./g,"").replace(",",".").match(/[\\d.]+/);return m?parseFloat(m[0]):0}function brl(n){return n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}
function list(){var q=S.q.toLowerCase();return S.items.map(function(x,i){x.i=i;return x}).filter(function(x){return!q||(x.name+" "+(x.description||"")+" "+(x.seller||"")).toLowerCase().indexOf(q)>-1})}
function card(x){var a=D.kind==="media"?'<button data-play="'+x.i+'">Tocar</button><button class="ghost" data-fav="'+x.i+'">'+(S.favs.indexOf(x.i)>-1?"♥":"♡")+"</button>":'<button data-add="'+x.i+'">Adicionar</button>';return'<article class="card">'+(x.image?'<img src="'+e(x.image)+'" alt="'+e(x.name)+'" loading="lazy" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px">':"")+'<strong>'+e(x.name)+"</strong>"+(x.description?'<span class="muted">'+e(x.description)+"</span>":"")+(x.seller?'<span class="muted">Vendido por '+e(x.seller)+"</span>":"")+(x.price?"<b>"+e(x.price)+"</b>":"")+a+"</article>"}
function grid(a){return a.length?'<div class="grid">'+a.map(card).join("")+"</div>":'<p class="empty">Nada encontrado.</p>'}
var search='<div class="bar"><input id="q" placeholder="Buscar" aria-label="Buscar" value="'+"{{q}}"+'"></div>';
var V={catalogo:function(){return"<h1>"+e(D.brand)+"</h1>"+search.replace("{{q}}",e(S.q))+grid(list())},inicio:function(){return"<h1>"+e(D.brand)+"</h1>"+grid(list())},busca:function(){return"<h1>Buscar</h1>"+search.replace("{{q}}",e(S.q))+grid(list())},
biblioteca:function(){return"<h1>Favoritos</h1>"+grid(S.favs.map(function(i){var x=S.items[i];x.i=i;return x}))},
carrinho:function(){var t=S.cart.reduce(function(s,i){return s+num(S.items[i].price)},0);return"<h1>Carrinho</h1>"+(S.cart.length?"<table>"+S.cart.map(function(i,k){return"<tr><td>"+e(S.items[i].name)+"</td><td>"+e(S.items[i].price||"")+'</td><td><button class="ghost" data-rm="'+k+'">Remover</button></td></tr>'}).join("")+"</table><p><b>Total: "+brl(t)+'</b></p><button data-checkout="1">Finalizar pedido</button>':'<p class="empty">Carrinho vazio.</p>')},
pedidos:function(){return"<h1>Pedidos</h1>"+(S.orders.length?"<table><tr><th>#</th><th>Itens</th><th>Total</th><th>Status</th></tr>"+S.orders.map(function(o,k){return"<tr><td>"+(k+1)+"</td><td>"+e(o.items.join(", "))+"</td><td>"+brl(o.total)+"</td><td>"+e(o.status)+"</td></tr>"}).join("")+"</table>":'<p class="empty">Nenhum pedido ainda.</p>')},
vender:function(){return'<h1>Painel do vendedor</h1><form id="sell" class="bar"><input name="name" placeholder="Produto" required><input name="price" placeholder="Preço (R$)" required><input name="seller" placeholder="Sua loja" required><button>Publicar</button></form>'+grid(list().filter(function(x){return x.own}))},
painel:function(){if(!S.user)return V.conta();return"<h1>Olá, "+e(S.user)+'</h1><div class="grid"><div class="card"><span class="muted">Registros</span><span class="kpi">'+S.records.length+'</span></div><div class="card"><span class="muted">Plano</span><span class="kpi">'+e(S.plan||"—")+"</span></div></div>"},
registros:function(){if(!S.user)return V.conta();return'<h1>Registros</h1><form id="rec" class="bar"><input name="t" placeholder="Novo registro" required><button>Adicionar</button></form>'+(S.records.length?"<table>"+S.records.map(function(r,k){return"<tr><td>"+e(r)+'</td><td><button class="ghost" data-del="'+k+'">Excluir</button></td></tr>'}).join("")+"</table>":'<p class="empty">Nenhum registro.</p>')},
planos:function(){return"<h1>Planos</h1>"+'<div class="grid">'+S.items.map(function(x,i){return'<article class="card"><strong>'+e(x.name)+"</strong>"+(x.description?'<span class="muted">'+e(x.description)+"</span>":"")+(x.price?"<b>"+e(x.price)+"</b>":"")+'<button data-plan="'+i+'">'+(S.plan===x.name?"Plano atual":"Assinar")+"</button></article>"}).join("")+"</div>"},
admin:function(){if(!S.role)return V.conta();if(!S.adm){admLoad();return"<h1>Carregando painel...</h1>"}var a=S.adm,t=a.orders.reduce(function(s,o){return s+(o.total||0)},0);return"<h1>Painel do "+(S.role==="owner"?"dono":"administrador")+'</h1><div class="grid"><div class="card"><span class="muted">Faturamento</span><span class="kpi">'+brl(t)+'</span></div><div class="card"><span class="muted">Pedidos</span><span class="kpi">'+a.orders.length+'</span></div><div class="card"><span class="muted">Ticket médio</span><span class="kpi">'+brl(a.orders.length?t/a.orders.length:0)+'</span></div><div class="card"><span class="muted">Clientes</span><span class="kpi">'+a.users+"</span></div></div><h2>Pedidos</h2>"+(a.orders.length?"<table>"+a.orders.map(function(o){return"<tr><td>"+e((o.items||[]).join(", "))+"</td><td>"+brl(o.total||0)+"</td><td>"+e(o.status||"")+"</td></tr>"}).join("")+"</table>":'<p class="empty">Nenhum pedido.</p>')+"<h2>Anúncios publicados</h2>"+(a.listings.length?"<table>"+a.listings.map(function(l){return"<tr><td>"+e(l.name)+"</td><td>"+e(l.price||"")+"</td><td>"+e(l.seller||"")+'</td><td><button class="ghost" data-admdel="'+e(l.id)+'">Remover</button></td></tr>'}).join("")+"</table>":'<p class="empty">Nenhum anúncio.</p>')+'<p><button class="ghost" data-admref="1">Atualizar</button></p>'},
conta:function(){return S.user?'<h1>Conta</h1><p>'+e(S.user)+'</p><button class="ghost" data-logout="1">Sair</button>':'<h1>Entrar</h1><form id="login" class="bar"><input name="email" type="email" placeholder="Seu e-mail" required autocomplete="email">'+(D.cloud?'<input name="pw" type="password" placeholder="Senha (mín. 6)" minlength="6" required autocomplete="current-password"><button name="act" value="in">Entrar</button><button class="ghost" name="act" value="up">Criar conta</button>':'<button>Entrar</button>')+'</form><p class="muted" id="nx-msg"></p>'}};
function nav(){return D.views.concat(S.role?[["admin",S.role==="owner"?"Painel do dono":"Administração"]]:[]).map(function(v){return'<button data-view="'+v[0]+'" aria-current="'+(S.view===v[0])+'">'+e(v[1])+"</button>"}).join("")}
function player(){if(D.kind!=="media"||S.now<0)return"";return'<div class="player" data-section="player"><strong>'+e(S.items[S.now].name)+'</strong><button class="ghost" data-prev="1">‹</button><button data-next="1">›</button></div>'}
function r(){document.getElementById("nx-side").innerHTML="<b>"+e(D.brand)+"</b>"+nav();document.getElementById("nx-main").innerHTML=(V[S.view]||V[D.views[0][0]])()+player();save()}
document.addEventListener("click",function(ev){var t=ev.target.closest("button");if(!t)return;var d=t.dataset;
if(d.view)S.view=d.view;else if(d.add)S.cart.push(+d.add);else if(d.rm)S.cart.splice(+d.rm,1);
else if(d.checkout){var it=S.cart.map(function(i){return S.items[i]});var o={items:it.map(function(x){return x.name}),total:it.reduce(function(s,x){return s+num(x.price)},0),status:"Aguardando pagamento"};S.orders.push(o);S.cart=[];S.view="pedidos";if(D.wa)window.open(D.wa+"?text="+encodeURIComponent("Pedido: "+o.items.join(", ")+" — "+brl(o.total)),"_blank")}
else if(d.play){S.now=+d.play}else if(d.next){S.now=(S.now+1)%S.items.length}else if(d.prev){S.now=(S.now-1+S.items.length)%S.items.length}
else if(d.fav){var i=+d.fav,k=S.favs.indexOf(i);k>-1?S.favs.splice(k,1):S.favs.push(i)}else if(d.del)S.records.splice(+d.del,1);
else if(d.plan){if(!S.user){S.view="conta"}else S.plan=S.items[+d.plan].name}else if(d.admref){S.adm=null}else if(d.admdel){C.sb.from("nx_app_listings").delete().eq("id",d.admdel).then(function(){S.adm=null;S.items=S.items.filter(function(x){return x.id!==d.admdel});r()});return}else if(d.logout){if(C){C.sb.auth.signOut();C.u=null}S.role=null;S.adm=null;S.user=null;S.plan=null;S.cart=[];S.orders=[];S.records=[];S.favs=[]}else return;r()});
document.addEventListener("submit",function(ev){ev.preventDefault();var f=ev.target;if(f.id==="login"&&D.cloud){if(!C)return;var em=f.elements.email.value,pw=f.elements.pw.value,up=ev.submitter&&ev.submitter.value==="up",msg=document.getElementById("nx-msg");msg.textContent="Aguarde...";(up?C.sb.auth.signUp({email:em,password:pw}):C.sb.auth.signInWithPassword({email:em,password:pw})).then(function(x){if(x.error){msg.textContent=x.error.message;return}if(!x.data.session){msg.textContent="Conta criada. Confirme pelo e-mail e depois entre.";return}C.u=x.data.session.user.id;S.user=em;S.view=D.views[0][0];cloudLoad()});return}if(f.id==="login"){S.user=f.elements.email.value;S.view=D.views[0][0]}if(f.id==="rec")S.records.push(f.elements.t.value);if(f.id==="sell"&&C&&!C.u){S.view="conta";r();return}if(f.id==="sell"&&C)C.sb.from("nx_app_listings").insert({app_id:D.cloud.app,name:f.elements.name.value,price:"R$ "+f.elements.price.value.replace(/^R\\$\\s*/,""),seller:f.elements.seller.value}).then(function(x){if(x.error)alert("Não foi possível publicar: "+x.error.message)});if(f.id==="sell")S.items.push({name:f.elements.name.value,price:"R$ "+f.elements.price.value.replace(/^R\\$\\s*/,""),description:null,seller:f.elements.seller.value,own:true});r()});
document.addEventListener("input",function(ev){if(ev.target.id==="q"){S.q=ev.target.value;var p=ev.target.selectionStart;r();var n=document.getElementById("q");n.focus();n.setSelectionRange(p,p)}});r()})();`;

export function renderAppV2(a: AppInput): string {
  const data = JSON.stringify({ kind: a.kind, brand: a.brand, wa: a.wa, views: VIEWS[a.kind], items: a.items, cloud: a.cloud ?? null }).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(a.brand)}</title><meta name="description" content="${esc(a.brand)}"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;700;800&display=swap"><style>${CSS}</style></head><body><div class="app" data-app="${a.kind}"><nav id="nx-side" class="side" aria-label="Principal"></nav><main id="nx-main"></main></div><script type="application/json" id="nx-data">${data}</script><script>${RUNTIME}</script></body></html>`;
}
