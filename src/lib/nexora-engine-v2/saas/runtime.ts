/**
 * Etapa 4 — micro-runtime do app compilado (puro: só texto, sem dependências).
 * Etapa 5 — ponte de banco: com a marca nx-app do servidor e tabelas do projeto, troca o armazenamento pelo adaptador
 * da nuvem (contas reais via /api/public/app-auth, cadastros via /api/public/app-records), mantendo list/put/del.
 * Módulos pequenos e independentes, concatenados numa IIFE: armazenamento (adaptador trocável na Etapa 5),
 * rotas por hash, validação em tempo real, listas/quadro com busca, gaveta de cadastro/edição, indicadores e avisos.
 * Sem o script o app continua navegável por :target (HTML e CSS do compilador não dependem dele).
 */
const STORE = String.raw`
var D=JSON.parse(document.getElementById("nx-data").textContent),EN=D.ent||[],SC=D.runtimeScreens||(D.semantic||{}).screens||[],APP=D.key||String(D.brand||"app").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-");
function uid(){if(window.crypto&&crypto.randomUUID)return crypto.randomUUID();return"10000000-1000-4000-8000-100000000000".replace(/[018]/g,function(c){return(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16)})}
// Nuvem só quando o servidor marcou o app (meta nx-app) e o projeto tem tabelas reais; senão, prévia local no aparelho.
var META=document.querySelector('meta[name="nx-app"]'),P=META&&META.content,API=META&&String(META.getAttribute("data-api")||"").replace(/\/$/,""),TBL=D.tables||{},
 CLOUD=!!(P&&API&&EN.some(function(e){return TBL[e.slug]})),SK="nx-sess:"+P,who=null,NS="nx:"+APP+":";
// Cache no aparelho: na nuvem fica separado por conta (NS inclui a conta) para não misturar clientes no mesmo navegador.
var local={key:function(s){return NS+s},list:function(s){try{var v=JSON.parse(localStorage.getItem(this.key(s))||"[]");return Array.isArray(v)?v.filter(function(x){return x&&!x._seed}):[]}catch(_){return[]}},
 write:function(s,rows){try{localStorage.setItem(this.key(s),JSON.stringify(rows));return true}catch(_){return false}},
 put:function(s,o){var rows=this.list(s),i=rows.findIndex(function(x){return x.id===o.id});if(i<0)rows.unshift(o);else rows[i]=o;return this.write(s,rows)},
 del:function(s,id){return this.write(s,this.list(s).filter(function(x){return x.id!==id}))}};
// Adaptador do banco (Etapa 5): mesmo contrato list/put/del; grava no cache e envia pela fila durável.
var cloud={list:function(s){return who?local.list(s):[]},
 put:function(s,o){var en=ent(s),before=local.list(s);if(!who||!en||!TBL[s]||!local.put(s,o))return false;if(!enqueue({op:"put",e:s,id:o.id,row:toRow(en,o)})){local.write(s,before);return false}return true},
 del:function(s,id){var before=local.list(s);if(!who||!TBL[s]||!local.del(s,id))return false;if(!enqueue({op:"del",e:s,id:id})){local.write(s,before);return false}return true}};
var store=window.nxStore||(CLOUD?cloud:local);window.nxStore=store;
function ent(s){return EN.filter(function(e){return e.slug===s})[0]}
`;

const FORMAT = String.raw`
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function money(v){var s=String(v==null?"":v).trim().replace(/[R$\s]/g,"");if(!s)return NaN;if(s.indexOf(",")>=0)s=s.replace(/\./g,"").replace(",",".");return/^-?\d+(\.\d+)?$/.test(s)?+s:NaN}
var BRL=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
function show(f,v){if(v==null||v==="")return"—";if(f.type==="money"||(f.type==="calc"&&typeof v==="number"))return f.type==="money"?BRL.format(+v):String(v).replace(".",",");
 if(f.type==="date"){var p=String(v).split("-");return p.length===3?p[2]+"/"+p[1]+"/"+p[0]:v}if(f.type==="datetime")return String(v).replace("T"," ");return String(v)}
function calc(en,o){en.fields.forEach(function(f){if(f.type!=="calc"||!f.expr||!/^[\w\s.+\-*\/()|]+$/.test(f.expr))return;try{var v=Function("o","return "+f.expr)(o);o[f.name]=isFinite(v)?Math.round(v*100)/100:""}catch(_){}});return o}
`;

const VALIDATE = String.raw`
// Regras por tipo de campo; a mesma função serve para digitação, saída do campo e envio.
function check(f,raw){var v=String(raw==null?"":raw).trim();if(!v)return f.required?"Informe "+f.label.toLowerCase()+".":"";
 switch(f.type){case"email":return/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)?"":"E-mail inválido.";
 case"phone":var d=v.replace(/\D/g,"");return d.length>=10&&d.length<=13?"":"Informe DDD e número.";
 case"number":return/^-?\d+([.,]\d+)?$/.test(v)?"":"Use apenas números.";
 case"money":var m=money(v);return isNaN(m)?"Valor inválido. Ex.: 1.250,00":m<0?"O valor não pode ser negativo.":"";
 case"date":return/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))?"":"Data inválida.";
 case"datetime":return isNaN(Date.parse(v))?"Data e hora inválidas.":"";
 case"status":return(f.options||[]).indexOf(v)>=0?"":"Escolha uma opção da lista."}return v.length>2000?"Texto muito longo.":""}
function mark(form,f,msg){var el=form.elements[f.name];if(!el)return;var w=el.closest(".nx-f"),e=w&&w.querySelector(".nx-err");el.setAttribute("aria-invalid",msg?"true":"false");if(e){e.textContent=msg;e.hidden=!msg}}
function fieldsIn(form,en){return en.fields.filter(function(f){return f.type!=="calc"&&form.elements[f.name]})}
function validate(form,en){var first=null;fieldsIn(form,en).forEach(function(f){var m=check(f,form.elements[f.name].value);mark(form,f,m);if(m&&!first)first=form.elements[f.name]});return first}
document.addEventListener("input",function(ev){live(ev)});document.addEventListener("focusout",function(ev){var t=ev.target;if(t&&t.form&&t.form.dataset.entity){t.dataset.touched="1";live(ev)}});
function live(ev){var t=ev.target,form=t&&t.form;if(!form||!form.dataset.entity||!t.name)return;var en=ent(form.dataset.entity),f=en&&en.fields.filter(function(x){return x.name===t.name})[0];if(f&&(t.dataset.touched||form.dataset.tried))mark(form,f,check(f,t.value))}
`;

const RENDER = String.raw`
var Q={};
function rowsOf(s){var rows=store.list(s),q=(Q[s]||"").toLowerCase();return q?rows.filter(function(r){return Object.keys(r).some(function(k){return k!=="id"&&String(r[k]).toLowerCase().indexOf(q)>=0})}):rows}
function acts(s,id){return'<span class="nx-racts"><button type="button" class="nx-btn nx-btn-sm" data-nx-edit="'+s+":"+esc(id)+'">Editar</button><button type="button" class="nx-btn nx-btn-sm nx-btn-ghost" data-nx-del="'+s+":"+esc(id)+'">Excluir</button></span>'}
function renderList(box){var s=box.dataset.nxList,en=ent(s);if(!en)return;var all=store.list(s),rows=rowsOf(s),empty=box.querySelector("[data-nx-empty]"),none=box.querySelector("[data-nx-none]"),tb=box.querySelector("[data-nx-rows]"),kb=box.querySelector("[data-nx-kb]");
 if(empty)empty.hidden=all.length>0;if(none){none.hidden=!(all.length&&!rows.length);none.textContent="Nenhum resultado para “"+(Q[s]||"")+"”."}
 var tab=box.querySelector(".nx-scroll");if(tab)tab.hidden=!rows.length;
 if(tb){var cols=String(tb.dataset.cols||"").split(",").map(function(n){return en.fields.filter(function(f){return f.name===n})[0]}).filter(Boolean);
  tb.innerHTML=rows.map(function(r){return"<tr>"+cols.map(function(f){return"<td"+(f.type==="money"||f.type==="number"||f.type==="calc"?' class="nx-num"':"")+">"+esc(show(f,r[f.name]))+"</td>"}).join("")+'<td class="nx-num">'+acts(s,r.id)+"</td></tr>"}).join("")}
 if(kb){var sf=kb.dataset.nxKb,tf=en.fields.filter(function(f){return f.type!=="status"&&f.type!=="calc"})[0];kb.hidden=!all.length;kb.querySelectorAll("[data-col]").forEach(function(col){var c=rows.filter(function(r){return r[sf]===col.dataset.col});col.querySelector("small").textContent=c.length;
  col.querySelector(".nx-slot").innerHTML=c.map(function(r){return'<article class="nx-card"><strong>'+esc(tf?show(tf,r[tf.name]):"—")+"</strong>"+acts(s,r.id)+"</article>"}).join("")})}
 var n=box.closest(".nx-screen")&&box.closest(".nx-screen").querySelector("[data-nx-count]");if(n)n.textContent=all.length+(all.length===1?" registro":" registros")}
function renderKpis(){document.querySelectorAll("[data-kpi]").forEach(function(b){var p=b.dataset.kpi.split(":"),en=ent(p[0]);if(!en)return;var rows=store.list(p[0]),mf=en.fields.filter(function(f){return f.type==="money"||f.type==="calc"})[0];
 b.textContent=p[1]==="sum_money"&&mf?BRL.format(rows.reduce(function(a,r){return a+(+r[mf.name]||0)},0)):String(rows.length);var sm=b.parentNode.querySelector("small");if(sm)sm.textContent=rows.length?rows.length+(rows.length===1?" registro":" registros"):en.singular+" · sem registros ainda"})}
function renderAll(){document.querySelectorAll("[data-nx-list]").forEach(renderList);renderKpis()}
document.addEventListener("input",function(ev){var t=ev.target;if(t&&t.matches&&t.matches("[data-nx-q]")){Q[t.dataset.nxQ]=t.value.trim();renderAll()}});
var toastT=0;function toast(m){var t=document.querySelector("[data-nx-toast]");if(!t)return;t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(function(){t.hidden=true},2600)}
`;

const DRAWER = String.raw`
// Gaveta de cadastro: reaproveita o formulário da tela de inclusão (clonado), novo ou edição.
var dlg=null,back=null;
function formScreen(s){var f=document.querySelector('form[data-entity="'+s+'"]');return f&&f.closest(".nx-screen")}
function openForm(s,id){var sc=formScreen(s),en=ent(s);if(!sc||!en)return false;if(!dlg){dlg=document.createElement("dialog");dlg.className="nx-dlg";document.body.appendChild(dlg)}
 var f=sc.querySelector("form").cloneNode(true),h=sc.querySelector("h1");f.querySelectorAll("[id]").forEach(function(el){var o=el.id;el.id="d-"+o;var l=f.querySelector('[for="'+o+'"]');if(l)l.htmlFor="d-"+o});
 var cur=id?store.list(s).filter(function(x){return x.id===id})[0]:null;if(id&&!cur)return false;f.dataset.id=cur?cur.id:"";
 fieldsIn(f,en).forEach(function(x){if(cur&&cur[x.name]!=null)f.elements[x.name].value=x.type==="money"?String(cur[x.name]).replace(".",","):cur[x.name]});
 dlg.innerHTML='<div class="nx-dlg-h"><h2>'+(cur?"Editar "+esc(en.singular.toLowerCase()):esc(h?h.textContent:en.singular))+'</h2><button type="button" class="nx-btn nx-btn-ghost nx-btn-sm" data-nx-close aria-label="Fechar">✕</button></div>';dlg.appendChild(f);
 back=document.activeElement;if(dlg.showModal)dlg.showModal();else dlg.setAttribute("open","");var first=f.querySelector("input,select,textarea");if(first)first.focus();return true}
function closeForm(){if(!dlg)return;if(dlg.close)dlg.close();else dlg.removeAttribute("open");if(back&&back.focus)back.focus()}
document.addEventListener("click",function(ev){var t=ev.target.closest&&ev.target.closest("a,button");if(!t)return;var d=t.dataset,k;
 if(d.nxClose!==undefined){closeForm();return}
 if(d.nxNew&&openForm(d.nxNew)){ev.preventDefault();return}
 if(d.nxEdit){k=d.nxEdit.split(":");openForm(k[0],k.slice(1).join(":"));return}
 if(d.nxDel){k=d.nxDel.split(":");if(confirm("Excluir este registro?")){if(!store.del(k[0],k.slice(1).join(":"))){toast(failMsg());return}renderAll();toast(CLOUD?"Exclusão aguardando confirmação.":"Registro excluído.")}return}
 var hr=t.getAttribute("href");if(hr&&hr.indexOf("#s-")===0){var sc=document.getElementById(hr.slice(1)),f=sc&&sc.querySelector("form[data-entity]");if(f&&t.closest(".nx-main")&&openForm(f.dataset.entity)){ev.preventDefault()}}});
document.addEventListener("submit",function(ev){var form=ev.target,en=form&&form.dataset&&ent(form.dataset.entity);if(!en)return;ev.preventDefault();form.dataset.tried="1";var bad=validate(form,en);if(bad){bad.focus();return}
 var o={id:form.dataset.id||uid()},old=form.dataset.id?store.list(en.slug).filter(function(x){return x.id===o.id})[0]:null;o.created_at=old&&old.created_at||new Date().toISOString();
 fieldsIn(form,en).forEach(function(f){var v=form.elements[f.name].value.trim();o[f.name]=f.type==="money"?(v?money(v):""):f.type==="number"?(v?+v.replace(",","."):""):v});calc(en,o);
 if(!store.put(en.slug,o)){toast(failMsg());return}var inDlg=dlg&&dlg.contains(form);if(inDlg)closeForm();else{form.reset();delete form.dataset.tried;var l=document.querySelector('[data-nx-list="'+en.slug+'"]'),ls=l&&l.closest(".nx-screen");if(ls)location.hash=ls.id}
 renderAll();toast(CLOUD?"Alteração salva no aparelho; enviando ao servidor.":old?"Alterações salvas.":en.singular+" cadastrado.")});
`;

const CLOUD_JS = String.raw`
// Ponte de banco: colunas reais (f_ quando o campo começa com número), datas em ISO, fila serial com nova tentativa.
function col(f){return/^[a-z]/.test(f.name)?f.name:"f_"+f.name}
function pad(n){return(n<10?"0":"")+n}
function toRow(en,o){var r={};en.fields.forEach(function(f){var v=o[f.name];if(v===undefined)return;if(v===""||v==null){r[col(f)]=null;return}if(f.type==="datetime"){var t=new Date(v);r[col(f)]=isNaN(t)?null:t.toISOString();return}r[col(f)]=v});return r}
function fromRow(en,r){var o={id:r.id,created_at:r.created_at};en.fields.forEach(function(f){var v=r[col(f)];if(v==null){o[f.name]="";return}if(f.type==="money"||f.type==="number"||f.type==="calc"){o[f.name]=+v;return}
 if(f.type==="datetime"){var t=new Date(v);o[f.name]=isNaN(t)?"":t.getFullYear()+"-"+pad(t.getMonth()+1)+"-"+pad(t.getDate())+"T"+pad(t.getHours())+":"+pad(t.getMinutes());return}o[f.name]=String(v)});return o}
function readSess(){try{var s=JSON.parse(localStorage.getItem(SK)||"null");if(!s||!s.s)return null;var c=JSON.parse(atob(String(s.s).split(".")[0].replace(/-/g,"+").replace(/_/g,"/")));return c.p===P&&c.k==="s"&&c.u&&c.x*1000>Date.now()?{s:s.s,n:s.n||"",e:s.e||"",u:c.u}:null}catch(_){return null}}
function setWho(s){who=s;NS="nx:"+P+":"+APP+":"+(s?s.u+":":"")}
function qk(){return NS+"~q"}
function qGet(){try{var q=JSON.parse(localStorage.getItem(qk())||"[]");return Array.isArray(q)?q:[]}catch(_){return[]}}
function qSet(q){try{localStorage.setItem(qk(),JSON.stringify(q))}catch(_){lastErr="Sem espaço para guardar alterações neste aparelho";sync();return false}sync();return true}
function enqueue(m){m.k=uid();var q=qGet().filter(function(x){return!(x.e===m.e&&x.id===m.id)});q.push(m);if(!qSet(q))return false;flush();return true}
function api(path,b,auth){var h={"content-type":"application/json"};if(auth)h.authorization="Bearer "+who.s;return fetch(API+path,{method:"POST",headers:h,body:JSON.stringify(b)}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok){var e=new Error(j.error||"Não foi possível concluir.");e.status=r.status;throw e}return j})})}
function rec(b){return api("/api/public/app-records",Object.assign({p:P},b),true)}
var busy=false,tries=0,RT=0,lastErr="";
function flush(){if(busy||!who)return;var q=qGet();if(!q.length)return;busy=true;var m=q[0],u=who.u;
 rec(m.op==="put"?{a:"put",e:m.e,id:m.id,row:m.row}:{a:"del",e:m.e,id:m.id}).then(function(){busy=false;tries=0;lastErr="";if(!who||who.u!==u)return;qSet(qGet().filter(function(x){return x.k!==m.k}));flush()},function(err){busy=false;if(!who||who.u!==u)return;
  if(err.status===401){signOut("Sua sessão expirou. Entre novamente.",true);return}
  if(err.status>=400&&err.status<500&&err.status!==408&&err.status!==429){qSet(qGet().filter(function(x){return x.k!==m.k}));toast(err.message);pull();return}
  tries=Math.min(tries+1,6);lastErr="Sem conexão com o servidor";sync();clearTimeout(RT);RT=setTimeout(flush,Math.min(60000,1500*Math.pow(2,tries-1)))})}
function pull(){if(!who)return Promise.resolve();var u=who.u,ss=EN.filter(function(e){return TBL[e.slug]}).map(function(e){return e.slug});
 return rec({a:"list",e:ss}).then(function(j){if(!who||who.u!==u)return;var q=qGet();lastErr="";
  ss.forEach(function(s){var en=ent(s),mine=local.list(s),rows=((j.rows||{})[s]||[]).map(function(r){return fromRow(en,r)});
   q.filter(function(m){return m.e===s}).forEach(function(m){rows=rows.filter(function(r){return r.id!==m.id});var o=m.op==="put"&&mine.filter(function(x){return x.id===m.id})[0];if(o)rows.unshift(o)});local.write(s,rows)});renderAll();sync()},
 function(err){if(err.status===401)signOut("Sua sessão expirou. Entre novamente.",true);else{lastErr="Sem conexão com o servidor";sync()}})}
function failMsg(){if(lastErr)return lastErr;return!CLOUD?"Não foi possível salvar neste aparelho.":!who?"Entre na sua conta para salvar.":"Este cadastro ainda não está ligado ao banco."}
function sync(){var n=CLOUD&&who?qGet().length:0,t=!CLOUD?"Dados salvos neste aparelho":!who?"":n?n+(n===1?" alteração aguardando envio":" alterações aguardando envio"):lastErr||"Dados salvos na nuvem";
 document.querySelectorAll("[data-nx-sync]").forEach(function(el){el.textContent=t;el.dataset.state=!CLOUD?"local":n||lastErr?"wait":"ok"});
 document.querySelectorAll("[data-nx-who]").forEach(function(el){el.textContent=who?who.n||who.e:"";el.hidden=!who});
 document.querySelectorAll("[data-nx-logout]").forEach(function(el){el.hidden=!who})}
function authScreen(){return SC.filter(function(s){return s.kind==="auth"})[0]}
var NEXT=null,UP=false;
function authMsg(t,bad){document.querySelectorAll("[data-nx-amsg]").forEach(function(el){el.textContent=t;el.hidden=!t;if(bad)el.dataset.bad="1";else delete el.dataset.bad})}
function setMode(up){UP=up;document.querySelectorAll("[data-nx-up]").forEach(function(el){el.hidden=!up});document.querySelectorAll("[data-nx-mode]").forEach(function(b){b.textContent=up?"Já tenho conta — entrar":"Criar conta"});
 document.querySelectorAll("[data-nx-login]").forEach(function(b){b.textContent=up?"Criar conta e entrar":"Entrar"});document.querySelectorAll('[data-nx-auth] input[type="password"]').forEach(function(i){i.autocomplete=up?"new-password":"current-password"})}
// Saída voluntária apaga o cache da conta neste aparelho; sessão expirada (keep) preserva a fila para reenviar ao entrar de novo.
function signOut(msg,keep){var u=who;try{localStorage.removeItem(SK)}catch(_){}if(u&&!keep){try{Object.keys(localStorage).filter(function(k){return k.indexOf("nx:"+P+":"+APP+":"+u.u+":")===0}).forEach(function(k){localStorage.removeItem(k)})}catch(_){}}
 setWho(null);clearTimeout(RT);renderAll();sync();var a=authScreen();authMsg(msg||"",!!msg);if(a)location.hash="s-"+a.id;else location.hash=""}
function fErr(i,msg){i.setAttribute("aria-invalid",msg?"true":"false");var e=i.closest(".nx-f")&&i.closest(".nx-f").querySelector(".nx-err");if(e){e.hidden=!msg;e.textContent=msg}}
document.addEventListener("click",function(ev){var t=ev.target.closest&&ev.target.closest("[data-nx-login],[data-nx-mode],[data-nx-logout]");if(!t)return;
 if(t.hasAttribute("data-nx-mode")){setMode(!UP);authMsg("");return}
 if(t.hasAttribute("data-nx-logout")){var n=qGet().length;if(n&&!confirm(n+(n===1?" alteração ainda não chegou":" alterações ainda não chegaram")+" ao servidor e será perdida. Sair mesmo assim?"))return;signOut("",false);return}
 var f=t.closest("form"),em=f&&f.querySelector('input[type="email"]'),pw=f&&f.querySelector('input[type="password"]'),nm=f&&f.querySelector("[data-nx-up] input"),bad=null;if(!em||!pw)return;
 [[em,/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim())?"":"E-mail inválido."],[pw,pw.value.length>=6?"":"A senha precisa de ao menos 6 caracteres."]].concat(CLOUD&&UP&&nm?[[nm,nm.value.trim().length>=2?"":"Informe seu nome."]]:[]).forEach(function(p){fErr(p[0],p[1]);if(p[1]&&!bad)bad=p[0]});
 if(bad){ev.preventDefault();bad.focus();return}
 if(!CLOUD)return;
 ev.preventDefault();if(t.dataset.busy)return;t.dataset.busy="1";t.setAttribute("aria-busy","true");authMsg("Aguarde...");var go=NEXT?"#"+NEXT:t.getAttribute("href")||"";
 api("/api/public/app-auth",UP?{a:"signup",p:P,n:nm.value.trim(),e:em.value.trim(),pw:pw.value}:{a:"login",p:P,e:em.value.trim(),pw:pw.value}).then(function(j){try{localStorage.setItem(SK,JSON.stringify({s:j.s,n:j.n,e:j.e}))}catch(_){}var s=readSess();
  if(!s){authMsg("Não foi possível manter a sessão neste navegador.",true);return}setWho(s);pw.value="";authMsg("");NEXT=null;renderAll();sync();location.hash=go;return pull().then(flush)},function(err){authMsg(err.message||"Não foi possível entrar.",true)}).then(function(){delete t.dataset.busy;t.removeAttribute("aria-busy")})});
document.addEventListener("keydown",function(ev){var f=ev.key==="Enter"&&ev.target.closest&&ev.target.closest("[data-nx-auth]"),l=f&&f.querySelector("[data-nx-login]");if(l){ev.preventDefault();l.click()}});
addEventListener("online",function(){if(who)pull().then(flush)});
`;

const ROUTER = String.raw`
// Rotas por hash: título, foco no título da tela e topo da página; na nuvem, telas internas exigem conta.
function route(){var id=location.hash.slice(1),sc=id&&document.getElementById(id);if(!sc||!sc.classList.contains("nx-screen"))sc=document.querySelector(".nx-screen[data-default]");if(!sc)return;var a=authScreen();
 if(CLOUD&&a){if(!who&&sc.classList.contains("nx-ws")){NEXT=sc.id;location.replace("#s-"+a.id);return}if(who&&sc.id==="s-"+a.id){var l=sc.querySelector("[data-nx-login]");if(l&&l.getAttribute("href")){location.replace(l.getAttribute("href"));return}}}
 var h=sc.querySelector("h1");document.title=(h?h.textContent.trim()+" — ":"")+D.brand;if(id&&h){h.tabIndex=-1;h.focus({preventScroll:true})}scrollTo(0,0)}
addEventListener("hashchange",route);
addEventListener("storage",function(ev){if(ev.key===SK){setWho(readSess());renderAll();sync();route();return}if(ev.key&&ev.key.indexOf("nx:"+APP+":")===0)renderAll()});
if(CLOUD){setWho(readSess());document.querySelectorAll("[data-nx-mode]").forEach(function(b){b.hidden=false})}else authMsg("Prévia local: sem conta real — os dados ficam só neste aparelho.");
setMode(false);renderAll();sync();route();if(who)pull().then(flush);document.documentElement.dataset.nxRuntime="1";
`;

export const RUNTIME_VERSION = "nexora.runtime.v2" as const;
export const SAAS_RUNTIME = `(function(){"use strict";${STORE}${FORMAT}${VALIDATE}${RENDER}${DRAWER}${CLOUD_JS}${ROUTER}})();`;
