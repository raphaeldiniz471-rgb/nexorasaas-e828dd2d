/**
 * Etapa 4 — micro-runtime do app compilado (puro: só texto, sem dependências).
 * Módulos pequenos e independentes, concatenados numa IIFE: armazenamento (adaptador trocável na Etapa 5),
 * rotas por hash, validação em tempo real, listas/quadro com busca, gaveta de cadastro/edição, indicadores e avisos.
 * Sem o script o app continua navegável por :target (HTML e CSS do compilador não dependem dele).
 */
const STORE = String.raw`
var D=JSON.parse(document.getElementById("nx-data").textContent),EN=D.ent||[],APP=String(D.brand||"app").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-");
function uid(){return(window.crypto&&crypto.randomUUID)?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2)}
// Adaptador local (aparelho). A Etapa 5 troca window.nxStore pelo banco com o mesmo contrato list/put/del.
var local={key:function(s){return"nx:"+APP+":"+s},list:function(s){try{var v=JSON.parse(localStorage.getItem(this.key(s))||"[]");return Array.isArray(v)?v.filter(function(x){return x&&!x._seed}):[]}catch(_){return[]}},
 write:function(s,rows){try{localStorage.setItem(this.key(s),JSON.stringify(rows));return true}catch(_){return false}},
 put:function(s,o){var rows=this.list(s),i=rows.findIndex(function(x){return x.id===o.id});if(i<0)rows.unshift(o);else rows[i]=o;return this.write(s,rows)},
 del:function(s,id){return this.write(s,this.list(s).filter(function(x){return x.id!==id}))}};
var store=window.nxStore||local;window.nxStore=store;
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
 if(d.nxDel){k=d.nxDel.split(":");if(confirm("Excluir este registro?")){store.del(k[0],k.slice(1).join(":"));renderAll();toast("Registro excluído.")}return}
 var hr=t.getAttribute("href");if(hr&&hr.indexOf("#s-")===0){var sc=document.getElementById(hr.slice(1)),f=sc&&sc.querySelector("form[data-entity]");if(f&&t.closest(".nx-main")&&openForm(f.dataset.entity)){ev.preventDefault()}}});
document.addEventListener("submit",function(ev){var form=ev.target,en=form&&form.dataset&&ent(form.dataset.entity);if(!en)return;ev.preventDefault();form.dataset.tried="1";var bad=validate(form,en);if(bad){bad.focus();return}
 var o={id:form.dataset.id||uid()},old=form.dataset.id?store.list(en.slug).filter(function(x){return x.id===o.id})[0]:null;o.created_at=old&&old.created_at||new Date().toISOString();
 fieldsIn(form,en).forEach(function(f){var v=form.elements[f.name].value.trim();o[f.name]=f.type==="money"?(v?money(v):""):f.type==="number"?(v?+v.replace(",","."):""):v});calc(en,o);
 if(!store.put(en.slug,o)){toast("Não foi possível salvar neste aparelho.");return}var inDlg=dlg&&dlg.contains(form);if(inDlg)closeForm();else{form.reset();delete form.dataset.tried;var l=document.querySelector('[data-nx-list="'+en.slug+'"]'),ls=l&&l.closest(".nx-screen");if(ls)location.hash=ls.id}
 renderAll();toast(old?"Alterações salvas.":en.singular+" cadastrado.")});
`;

const ROUTER = String.raw`
// Rotas por hash: título, foco no título da tela e topo da página; login valida antes de seguir.
function route(){var id=location.hash.slice(1),sc=id&&document.getElementById(id);if(!sc||!sc.classList.contains("nx-screen"))sc=document.querySelector(".nx-screen[data-default]");if(!sc)return;var h=sc.querySelector("h1");
 document.title=(h?h.textContent.trim()+" — ":"")+D.brand;if(id&&h){h.tabIndex=-1;h.focus({preventScroll:true})}scrollTo(0,0)}
addEventListener("hashchange",route);
document.addEventListener("click",function(ev){var a=ev.target.closest&&ev.target.closest("[data-nx-login]");if(!a)return;var f=a.closest("form"),bad=null;if(!f)return;f.querySelectorAll("input[required]").forEach(function(i){var ok=i.type==="email"?/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(i.value.trim()):i.value.length>=6;i.setAttribute("aria-invalid",ok?"false":"true");var e=i.closest(".nx-f").querySelector(".nx-err");if(e){e.hidden=ok;e.textContent=ok?"":i.type==="email"?"E-mail inválido.":"A senha precisa de ao menos 6 caracteres."}if(!ok&&!bad)bad=i});if(bad){ev.preventDefault();bad.focus()}});
addEventListener("storage",function(ev){if(ev.key&&ev.key.indexOf("nx:"+APP+":")===0)renderAll()});
renderAll();route();document.documentElement.dataset.nxRuntime="1";
`;

export const RUNTIME_VERSION = "nexora.runtime.v1" as const;
export const SAAS_RUNTIME = `(function(){"use strict";${STORE}${FORMAT}${VALIDATE}${RENDER}${DRAWER}${ROUTER}})();`;
