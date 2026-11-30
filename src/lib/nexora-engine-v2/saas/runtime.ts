/**
 * Etapa 4 — micro-runtime do app compilado (puro: só texto, sem dependências).
 * Etapa 5 — ponte de banco: com a marca nx-app do servidor e tabelas do projeto, troca o armazenamento pelo adaptador
 * da nuvem (contas reais via /api/public/app-auth, cadastros via /api/public/app-records), mantendo list/put/del.
 * Módulos pequenos e independentes, concatenados numa IIFE: armazenamento (adaptador trocável na Etapa 5),
 * rotas por hash, validação em tempo real, listas/quadro com busca, gaveta de cadastro/edição, indicadores e avisos.
 * Sem o script o app continua navegável por :target (HTML e CSS do compilador não dependem dele).
 */
import { compositionMetric } from "./screen-synthesis";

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
var adapter=window.nxStore||(CLOUD?cloud:local),store={list:function(s){return adapter.list(s)},put:function(s,o){var ok=adapter.put(s,o);if(ok)renderAll();return ok},del:function(s,id){var ok=adapter.del(s,id);if(ok)renderAll();return ok}};window.nxStore=store;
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
 case"number":return/^\d+([.,]\d+)?$/.test(v)?"":"Use apenas números não negativos.";
 case"money":var m=money(v);return isNaN(m)?"Valor inválido. Ex.: 1.250,00":m<0?"O valor não pode ser negativo.":"";
 case"date":return/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v?"":"Data inválida.";
 case"datetime":return isNaN(Date.parse(v))?"Data e hora inválidas.":"";
 case"status":return(f.options||[]).indexOf(v)>=0?"":"Escolha uma opção da lista."}return v.length>2000?"Texto muito longo.":""}
function mark(form,f,msg){var el=form.elements[f.name];if(!el)return;var w=el.closest(".nx-f"),e=w&&w.querySelector(".nx-err");el.setAttribute("aria-invalid",msg?"true":"false");if(e){e.textContent=msg;e.hidden=!msg}}
function fieldsIn(form,en){return en.fields.filter(function(f){return f.type!=="calc"&&form.elements[f.name]})}
function validate(form,en){var first=null;fieldsIn(form,en).forEach(function(f){var m=check(f,form.elements[f.name].value);mark(form,f,m);if(m&&!first)first=form.elements[f.name]});return first}
document.addEventListener("input",function(ev){live(ev)});document.addEventListener("focusout",function(ev){var t=ev.target;if(t&&t.form&&t.form.dataset.entity){t.dataset.touched="1";live(ev)}});
function maskInput(t){var k=t&&t.dataset.nxMask;if(!k||!t.value)return;var raw=t.value,d=raw.replace(/\D/g,"");if(k==="money"){var n=money(raw);if(Number.isFinite(n)&&n>=0)t.value=BRL.format(n);return}
 if(k==="cpf"&&d.length<=11)t.value=d.replace(/^(\d{3})(\d)/,"$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/,"$1.$2.$3").replace(/(\d{3})\.(\d{3})\.(\d{3})(\d{1,2})$/,"$1.$2.$3-$4");
 if(k==="phone"&&d.length>=10&&d.length<=13){var country=d.length>11&&d.indexOf("55")===0?"+55 ":"";if(country)d=d.slice(2);if(d.length===10||d.length===11)t.value=country+"("+d.slice(0,2)+") "+d.slice(2,-4)+"-"+d.slice(-4)}}
document.addEventListener("focusout",function(ev){maskInput(ev.target)});
function live(ev){var t=ev.target,form=t&&t.form;if(!form||!form.dataset.entity||!t.name)return;var en=ent(form.dataset.entity),f=en&&en.fields.filter(function(x){return x.name===t.name})[0];if(f&&(t.dataset.touched||form.dataset.tried))mark(form,f,check(f,t.value))}
`;

const RENDER = String.raw`
var Q={},FILTER={},SEL={},CF={},CS={};
function listScope(s,box){return box&&box.dataset.nxScope||s}
function rowsOf(s,box){var scope=listScope(s,box),rows=store.list(s),q=(Q[scope]||"").toLowerCase();var en=ent(s),sf=en&&en.fields.filter(function(f){return f.name===(en.anatomy||{}).status})[0],facets=box&&CF[box.dataset.nxScope]||{};return rows.filter(function(r){return Object.keys(facets).every(function(f){return!facets[f]||r[f]===facets[f]})&&(!FILTER[scope]||!sf||r[sf.name]===FILTER[scope])&&(!q||en.fields.some(function(f){return String(r[f.name]==null?"":r[f.name]).toLowerCase().indexOf(q)>=0}))})}
function actionLabel(s,k,fallback){var sc=((D.semantic||{}).screens||[]).filter(function(x){return x.kind==="list"&&(x.entity===s||x.entity===(ent(s)||{}).label)})[0],a=sc&&(sc.actions||[]).filter(function(x){return x.kind===k})[0];return esc(a?a.label:fallback)}
function acts(s,id){return'<span class="nx-racts"><button type="button" class="nx-btn nx-btn-sm" data-nx-edit="'+s+":"+esc(id)+'">'+actionLabel(s,"update","Editar")+'</button><button type="button" class="nx-btn nx-btn-sm nx-btn-ghost" data-nx-del="'+s+":"+esc(id)+'">'+actionLabel(s,"delete","Excluir")+'</button></span>'}
function renderList(box){var s=box.dataset.nxList,en=ent(s);if(!en)return;var all=store.list(s),rows=rowsOf(s,box),empty=box.querySelector("[data-nx-empty]"),none=box.querySelector("[data-nx-none]"),tb=box.querySelector("[data-nx-rows]"),kb=box.querySelector("[data-nx-kb]");
 if(empty)empty.hidden=all.length>0;if(none){none.hidden=!(all.length&&!rows.length);none.textContent="Nenhum resultado para “"+([Q[listScope(s,box)],FILTER[listScope(s,box)]].concat(Object.values(CF[box.dataset.nxScope]||{})).filter(Boolean).join(" · "))+"”."}
 var tab=box.querySelector(".nx-scroll");if(tab)tab.hidden=!rows.length;
 if(tb){var cols=String(tb.dataset.cols||"").split(",").map(function(n){return en.fields.filter(function(f){return f.name===n})[0]}).filter(Boolean);
  tb.innerHTML=rows.map(function(r){return"<tr>"+cols.map(function(f){return"<td"+(f.type==="money"||f.type==="number"||f.type==="calc"?' class="nx-num"':"")+">"+esc(show(f,r[f.name]))+"</td>"}).join("")+'<td class="nx-num">'+acts(s,r.id)+"</td></tr>"}).join("")}
 renderAnatomy(box,en,rows);renderCompositionRecords(box,en,rows);
 if(kb){var sf=kb.dataset.nxKb,tf=en.fields.filter(function(f){return f.type!=="status"&&f.type!=="calc"})[0];kb.hidden=!all.length;kb.querySelectorAll("[data-col]").forEach(function(col){var c=rows.filter(function(r){return r[sf]===col.dataset.col});col.querySelector("small").textContent=c.length;
  col.querySelector(".nx-slot").innerHTML=c.map(function(r){return'<article class="nx-card"><strong>'+esc(tf?show(tf,r[tf.name]):"—")+"</strong>"+meta(en,r)+moves(en,r)+acts(s,r.id)+"</article>"}).join("")})}
 var n=box.closest(".nx-screen")&&box.closest(".nx-screen").querySelector("[data-nx-count]");if(n)n.textContent=all.length+(all.length===1?" registro":" registros")}
function renderKpis(){document.querySelectorAll("[data-kpi]").forEach(function(b){var p=b.dataset.kpi.split(":"),en=ent(p[0]);if(!en)return;var rows=store.list(p[0]),mf=en.fields.filter(function(f){return f.type==="money"||f.type==="calc"})[0];
 b.textContent=p[1]==="sum_money"&&mf?BRL.format(rows.reduce(function(a,r){return a+(+r[mf.name]||0)},0)):String(rows.length);var sm=b.parentNode.querySelector("small");if(sm)sm.textContent=rows.length?rows.length+(rows.length===1?" registro":" registros"):en.singular+" · sem registros ainda"})}
function renderAll(){document.querySelectorAll("[data-nx-list]").forEach(renderList);renderKpis();renderDashboard();renderCompositions()}
function titleOf(en,r){var a=en.anatomy||{},f=en.fields.filter(function(f){return f.name===a.title})[0]||en.fields[0];return f?show(f,r[f.name]):"—"}
function meta(en,r){return '<div class="nx-meta">'+en.fields.filter(function(f){return f.type!=="longtext"&&f.name!==(en.anatomy||{}).title}).slice(0,4).map(function(f){return'<span>'+esc(f.label)+': '+esc(show(f,r[f.name]))+'</span>'}).join('')+'</div>'}
function moves(en,r){var sf=en.fields.filter(function(f){return f.name===(en.anatomy||{}).status})[0];if(!sf)return"";var k=sf.options.indexOf(r[sf.name]);return'<span class="nx-racts">'+(k>0?'<button class="nx-btn nx-btn-sm nx-btn-ghost" type="button" title="Voltar etapa" aria-label="Voltar etapa" data-nx-move="'+en.slug+':'+esc(r.id)+':'+(k-1)+'">←</button>':'')+(k>=0&&k<sf.options.length-1?'<button class="nx-btn nx-btn-sm nx-btn-ghost" type="button" title="Avançar etapa" aria-label="Avançar etapa" data-nx-move="'+en.slug+':'+esc(r.id)+':'+(k+1)+'">→</button>':'')+'</span>'}
function renderAnatomy(box,en,rows){var s=en.slug,master=box.querySelector('[data-nx-master]'),timeline=box.querySelector('[data-nx-timeline]'),cards=box.querySelector('[data-nx-cards]');
 if(master){master.hidden=!rows.length;var current=rows.filter(function(r){return r.id===SEL[s]})[0]||rows[0];if(!current){delete SEL[s];delete master.dataset.selected}else{SEL[s]=current.id;
 master.querySelector('[data-nx-master-list]').innerHTML=rows.map(function(r){var title=titleOf(en,r),ini=String(title).split(/\s+/).slice(0,2).map(function(x){return x.charAt(0)}).join('').toUpperCase();return'<button type="button" class="nx-record" data-nx-select="'+s+':'+esc(r.id)+'" aria-pressed="'+(r.id===current.id)+'"><span class="nx-initials">'+esc(ini)+'</span><span><strong>'+esc(title)+'</strong><small>'+esc(en.fields.filter(function(f){return f.name===(en.anatomy.secondary||[])[0]}).map(function(f){return show(f,r[f.name])}).join(''))+'</small></span></button>'}).join('');
 master.querySelector('[data-nx-detail]').innerHTML='<button class="nx-btn nx-btn-ghost nx-detail-back" type="button" data-nx-detail-back>← Voltar</button><h2>'+esc(titleOf(en,current))+'</h2><dl class="nx-dl">'+en.fields.map(function(f){return'<div><dt>'+esc(f.label)+'</dt><dd>'+esc(show(f,current[f.name]))+'</dd></div>'}).join('')+'</dl>'+acts(s,current.id)}}
 if(timeline){timeline.hidden=!rows.length;var date=(en.anatomy||{}).date;timeline.innerHTML=rows.slice().sort(function(a,b){return String(b[date]||'').localeCompare(String(a[date]||''))}).map(function(r){var df=en.fields.filter(function(f){return f.name===date})[0];return'<article class="nx-event"><time datetime="'+esc(r[date])+'">'+esc(df?show(df,r[date]):'—')+'</time><div class="nx-event-body"><h2>'+esc(titleOf(en,r))+'</h2>'+meta(en,r)+en.fields.filter(function(f){return f.type==="longtext"}).map(function(f){return'<p><b>'+esc(f.label)+'</b><br>'+esc(show(f,r[f.name]))+'</p>'}).join('')+acts(s,r.id)+'</div></article>'}).join('')}
 if(cards){cards.hidden=!rows.length;cards.innerHTML=rows.map(function(r){return'<article class="nx-card"><strong>'+esc(titleOf(en,r))+'</strong>'+meta(en,r)+acts(s,r.id)+'</article>'}).join('')}}
function datedRows(rows){return rows.filter(function(r){return Number.isFinite(Date.parse(r.created_at))})}
function renderDashboard(){var now=Date.now(),day=86400000,events=[];
 document.querySelectorAll('[data-nx-spark]').forEach(function(svg){var s=svg.dataset.nxSpark,rows=datedRows(store.list(s)),bins=[0,0,0,0,0,0,0],prev=0;rows.forEach(function(r){var age=Math.floor((now-Date.parse(r.created_at))/day);if(age>=0&&age<7)bins[6-age]++;else if(age>=7&&age<14)prev++});var current=bins.reduce(function(a,b){return a+b},0),mx=Math.max.apply(null,bins.concat([1]));svg.innerHTML=rows.length?'<polyline points="'+bins.map(function(v,i){return(i*20)+','+(30-v/mx*26).toFixed(1)}).join(' ')+'"/>':'';var small=svg.parentNode.querySelector('small');if(small&&prev)small.textContent=current+' novos · '+((current-prev)/prev*100).toFixed(1).replace('.',',')+'% vs 7 dias anteriores';else if(small&&current)small.textContent=current+' novos nos últimos 7 dias';});
 EN.forEach(function(en){datedRows(store.list(en.slug)).forEach(function(r){events.push({en:en,r:r,t:Date.parse(r.created_at)})})});events.sort(function(a,b){return b.t-a.t});document.querySelectorAll('[data-nx-feed]').forEach(function(list){list.innerHTML=events.length?events.slice(0,6).map(function(x){return'<li><span><b>'+esc(x.en.singular)+'</b> · '+esc(titleOf(x.en,x.r))+'</span><time datetime="'+esc(x.r.created_at)+'">'+esc(new Date(x.t).toLocaleDateString('pt-BR'))+'</time></li>'}).join(''):'<li><span>Nenhuma atividade registrada</span></li>'});
 document.querySelectorAll('[data-nx-distributions]').forEach(function(box){box.innerHTML=EN.filter(function(en){return en.anatomy&&en.anatomy.status}).map(function(en){var sf=en.fields.filter(function(f){return f.name===en.anatomy.status})[0],rows=store.list(en.slug);return'<section class="nx-dist"><h2>'+esc(en.label)+' · '+esc(sf.label)+'</h2>'+sf.options.map(function(o){var n=rows.filter(function(r){return r[sf.name]===o}).length;return'<label><span>'+esc(o)+'</span><b>'+n+'</b></label><progress aria-label="'+esc(o)+'" max="'+Math.max(1,rows.length)+'" value="'+n+'"></progress>'}).join('')+'</section>'}).join('')})}
document.addEventListener('change',function(ev){var t=ev.target;if(t&&t.matches&&t.matches('[data-nx-filter]')){FILTER[listScope(t.dataset.nxFilter,t.closest("[data-nx-list]"))]=t.value;renderAll()}});
document.addEventListener('click',function(ev){var t=ev.target.closest&&ev.target.closest('button');if(!t)return;var d=t.dataset,p,en,r;
 if(d.nxSelect){p=d.nxSelect.split(':');SEL[p[0]]=p.slice(1).join(':');var box=t.closest('[data-nx-list]');renderList(box);box.querySelector('[data-nx-master]').dataset.selected='1';return}
 if(d.nxDetailBack!==undefined){delete t.closest('[data-nx-master]').dataset.selected;return}
 if(d.nxMove){p=d.nxMove.split(':');en=ent(p[0]);r=store.list(p[0]).filter(function(r){return r.id===p[1]})[0];var sf=en&&en.fields.filter(function(f){return f.name===(en.anatomy||{}).status})[0],options=sf&&sf.options||[],index=+p[2],current=r&&sf?options.indexOf(r[sf.name]):-1,op=Number.isInteger(index)&&Math.abs(index-current)===1&&current>=0&&options[index];if(r&&op){var o=Object.assign({},r);o[sf.name]=op;if(store.put(p[0],o))renderAll();else toast(failMsg())}return}
 if(d.nxExport){en=ent(d.nxExport);if(!en)return;var rows=rowsOf(en.slug,t.closest('[data-nx-list]'));if(!rows.length){toast('Nenhum registro para exportar.');return}var cell=function(v){var x=String(v==null?'':v);if(/^[=+@-]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'},csv=[en.fields.map(function(f){return cell(f.label)}).join(';')].concat(rows.map(function(r){return en.fields.map(function(f){return cell(r[f.name])}).join(';')})).join('\r\n'),url=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=en.slug+'.csv';a.click();setTimeout(function(){URL.revokeObjectURL(url)},1000)}});
document.addEventListener("input",function(ev){var t=ev.target;if(t&&t.matches&&t.matches("[data-nx-q]")){Q[listScope(t.dataset.nxQ,t.closest("[data-nx-list]"))]=t.value.trim();renderAll()}});
var toastT=0;function toast(m){var t=document.querySelector("[data-nx-toast]");if(!t)return;t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(function(){t.hidden=true},2600)}
`;

const DRAWER = String.raw`
// Gaveta de cadastro: reaproveita o formulário da tela de inclusão (clonado), novo ou edição.
var dlg=null,back=null;
function formScreen(s){var f=document.querySelector('form[data-entity="'+s+'"]');return f&&f.closest(".nx-screen")}
function openForm(s,id){if(CLOUD&&!who){toast(failMsg());return false}var sc=formScreen(s),en=ent(s);if(!sc||!en)return false;if(!dlg){dlg=document.createElement("dialog");dlg.className="nx-dlg";document.body.appendChild(dlg)}
 var f=sc.querySelector("form").cloneNode(true),h=sc.querySelector("h1");f.querySelectorAll("[id]").forEach(function(el){var o=el.id;el.id="d-"+o;f.querySelectorAll("[aria-describedby]").forEach(function(x){if(x.getAttribute("aria-describedby")===o)x.setAttribute("aria-describedby","d-"+o)});var l=f.querySelector('[for="'+o+'"]');if(l)l.htmlFor="d-"+o});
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
document.addEventListener("submit",function(ev){var form=ev.target,en=form&&form.dataset&&ent(form.dataset.entity);if(!en)return;ev.preventDefault();if(CLOUD&&!who||dlg&&dlg.contains(form)&&!dlg.open)return;form.dataset.tried="1";var bad=validate(form,en);if(bad){bad.focus();return}
 var id=form.dataset.id||uid(),old=form.dataset.id?store.list(en.slug).filter(function(x){return x.id===id})[0]:null;if(form.dataset.id&&!old){toast("Este registro não está mais disponível. Reabra a lista.");return}var o=Object.assign({},old||{},{id:id,created_at:old&&old.created_at||new Date().toISOString()});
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
var epoch=0,revision=0,inflight=null,loading=null;
function setWho(s){epoch++;revision++;busy=false;inflight=null;loading=null;tries=0;lastErr="";clearTimeout(RT);who=s;NS="nx:"+P+":"+APP+":"+(s?s.u+":":"")}
function qk(){return NS+"~q"}
function qGet(){try{var q=JSON.parse(localStorage.getItem(qk())||"[]");return Array.isArray(q)?q:[]}catch(_){return[]}}
function qSet(q){try{localStorage.setItem(qk(),JSON.stringify(q))}catch(_){lastErr="Sem espaço para guardar alterações neste aparelho";sync();return false}sync();return true}
function enqueue(m){m.k=uid();var q=qGet().filter(function(x){return x.k===inflight||!(x.e===m.e&&x.id===m.id)});q.push(m);if(!qSet(q))return false;revision++;flush();return true}
function api(path,b,auth){var h={"content-type":"application/json"};if(auth){if(!who)return Promise.reject(new Error("Entre novamente"));h.authorization="Bearer "+who.s}var ctrl=new AbortController(),timer=setTimeout(function(){ctrl.abort()},20000);return fetch(API+path,{method:"POST",headers:h,body:JSON.stringify(b),signal:ctrl.signal}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok){var e=new Error(j.error||"Não foi possível concluir.");e.status=r.status;throw e}return j})}).finally(function(){clearTimeout(timer)})}
function rec(b){return api("/api/public/app-records",Object.assign({p:P},b),true).then(function(j){if(j.ok!==true){var err=new Error("O servidor não confirmou a operação.");err.status=502;throw err}return j})}
var busy=false,tries=0,RT=0,lastErr="";
function flush(){if(busy||!who)return;var q=qGet();if(!q.length)return;busy=true;var m=q[0],session=epoch;inflight=m.k;
 rec(m.op==="put"?{a:"put",e:m.e,id:m.id,row:m.row}:{a:"del",e:m.e,id:m.id}).then(function(j){if(session!==epoch)return;busy=false;inflight=null;tries=0;lastErr="";revision++;if(j.row&&j.row.created_at){var rows=local.list(m.e),r=rows.filter(function(x){return x.id===m.id})[0];if(r){r.created_at=j.row.created_at;local.write(m.e,rows);renderAll()}}if(!qSet(qGet().filter(function(x){return x.k!==m.k})))return;if(qGet().length)flush();else pull()},function(err){if(session!==epoch)return;busy=false;inflight=null;
  if(err.status===401){signOut("Sua sessão expirou. Entre novamente.",true);return}
  if(err.status>=400&&err.status<500&&err.status!==408&&err.status!==429){revision++;qSet(qGet().filter(function(x){return x.k!==m.k}));toast(err.message);pull().then(flush);return}
  tries=Math.min(tries+1,6);lastErr="Sem conexão com o servidor";sync();clearTimeout(RT);RT=setTimeout(flush,Math.min(60000,1500*Math.pow(2,tries-1)))})}
function pull(){if(!who)return Promise.resolve();if(loading)return loading;var session=epoch,rev=revision,ss=EN.filter(function(e){return TBL[e.slug]}).map(function(e){return e.slug});if(!ss.length)return Promise.resolve();
 var task=rec({a:"list",e:ss}).then(function(j){if(session!==epoch||rev!==revision)return;var q=qGet();lastErr="";
  ss.forEach(function(s){var en=ent(s),mine=local.list(s),rows=((j.rows||{})[s]||[]).map(function(r){return fromRow(en,r)});
   q.filter(function(m){return m.e===s}).forEach(function(m){rows=rows.filter(function(r){return r.id!==m.id});var o=m.op==="put"&&mine.filter(function(x){return x.id===m.id})[0];if(o)rows.unshift(o)});if(!local.write(s,rows))lastErr="Sem espaço para guardar dados neste aparelho"});renderAll();sync()},
  function(err){if(session!==epoch)return;if(err.status===401)signOut("Sua sessão expirou. Entre novamente.",true);else{lastErr="Sem conexão com o servidor";sync()}}).finally(function(){if(session!==epoch||loading!==task)return;loading=null;if(rev!==revision&&!qGet().length)pull()});loading=task;return task}
function failMsg(){if(lastErr)return lastErr;return!CLOUD?"Não foi possível salvar neste aparelho.":!who?"Entre na sua conta para salvar.":"Este cadastro ainda não está ligado ao banco."}
function sync(){var n=CLOUD&&who?qGet().length:0,t=!CLOUD?"Dados salvos neste aparelho":!who?"":n?n+(n===1?" alteração aguardando envio":" alterações aguardando envio"):lastErr||"Dados salvos na nuvem";
 document.querySelectorAll("[data-nx-sync]").forEach(function(el){el.textContent=t;el.dataset.state=!CLOUD?"local":n||lastErr?"wait":"ok"});
 document.querySelectorAll("[data-nx-who]").forEach(function(el){el.textContent=who?who.n||who.e:"";el.hidden=!who});
 document.querySelectorAll("[data-nx-logout]").forEach(function(el){el.hidden=!who})}
function authScreen(){return SC.filter(function(s){return s.kind==="auth"})[0]}
var NEXT=null,UP=false;
function authMsg(t,bad){document.querySelectorAll("[data-nx-amsg]").forEach(function(el){el.textContent=t;el.hidden=!t;if(bad)el.dataset.bad="1";else delete el.dataset.bad})}
function setMode(up){UP=up;document.querySelectorAll("[data-nx-up]").forEach(function(el){el.hidden=!up});document.querySelectorAll("[data-nx-mode]").forEach(function(b){if(b.dataset.nxMode){b.setAttribute("aria-pressed",String((b.dataset.nxMode==="signup")===up))}else b.textContent=up?"Já tenho conta — entrar":"Criar conta"});
 document.querySelectorAll("[data-nx-login]").forEach(function(b){b.textContent=up?"Criar conta e entrar":"Entrar"});document.querySelectorAll('[data-nx-auth] input[type="password"]').forEach(function(i){i.autocomplete=up?"new-password":"current-password"})}
// Saída voluntária apaga o cache da conta neste aparelho; sessão expirada (keep) preserva a fila para reenviar ao entrar de novo.
function signOut(msg,keep){var u=who;try{localStorage.removeItem(SK)}catch(_){}if(u&&!keep){try{Object.keys(localStorage).filter(function(k){return k.indexOf("nx:"+P+":"+APP+":"+u.u+":")===0}).forEach(function(k){localStorage.removeItem(k)})}catch(_){}}
 if(dlg){closeForm();dlg.innerHTML="";back=null}SEL={};FILTER={};Q={};CF={};CS={};setWho(null);setMode(false);clearTimeout(RT);renderAll();sync();var a=authScreen();authMsg(msg||"",!!msg);if(a)location.hash="s-"+a.id;else location.hash=""}
function fErr(i,msg){i.setAttribute("aria-invalid",msg?"true":"false");var e=i.closest(".nx-f")&&i.closest(".nx-f").querySelector(".nx-err");if(e){e.hidden=!msg;e.textContent=msg}}
document.addEventListener("click",function(ev){var t=ev.target.closest&&ev.target.closest("[data-nx-login],[data-nx-mode],[data-nx-logout],[data-nx-signup]");if(!t)return;
 if(t.hasAttribute("data-nx-signup")){setMode(CLOUD);authMsg("");return}
 if(t.hasAttribute("data-nx-mode")){setMode(t.dataset.nxMode?t.dataset.nxMode==="signup":!UP);authMsg(CLOUD?"":"Prévia local: sem conta real — os dados ficam só neste aparelho.");return}
 if(t.hasAttribute("data-nx-logout")){var n=qGet().length;if(n&&!confirm(n+(n===1?" alteração ainda não chegou":" alterações ainda não chegaram")+" ao servidor e será perdida. Sair mesmo assim?"))return;signOut("",false);return}
 var f=t.closest("form"),em=f&&f.querySelector('input[type="email"]'),pw=f&&f.querySelector('input[type="password"]'),nm=f&&f.querySelector("[data-nx-up] input"),bad=null;if(!em||!pw)return;
 [[em,/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim())?"":"E-mail inválido."],[pw,pw.value.length>=6?"":"A senha precisa de ao menos 6 caracteres."]].concat(CLOUD&&UP&&nm?[[nm,nm.value.trim().length>=2?"":"Informe seu nome."]]:[]).forEach(function(p){fErr(p[0],p[1]);if(p[1]&&!bad)bad=p[0]});
 if(bad){ev.preventDefault();bad.focus();return}
 if(!CLOUD){if(UP){ev.preventDefault();authMsg("Abra a prévia conectada para criar uma conta real.",true)}return}
 ev.preventDefault();if(t.dataset.busy)return;t.dataset.busy="1";t.setAttribute("aria-busy","true");authMsg("Aguarde...");var go=NEXT?"#"+NEXT:t.getAttribute("href")||"",attempt=epoch;
 api("/api/public/app-auth",UP?{a:"signup",p:P,n:nm.value.trim(),e:em.value.trim(),pw:pw.value}:{a:"login",p:P,e:em.value.trim(),pw:pw.value}).then(function(j){if(attempt!==epoch)return;try{localStorage.setItem(SK,JSON.stringify({s:j.s,n:j.n,e:j.e}))}catch(_){}var s=readSess();
  if(!s){authMsg("Não foi possível manter a sessão neste navegador.",true);return}setWho(s);pw.value="";authMsg("");NEXT=null;renderAll();sync();location.hash=go;return pull().then(flush)},function(err){if(attempt===epoch)authMsg(err.message||"Não foi possível entrar.",true)}).then(function(){delete t.dataset.busy;t.removeAttribute("aria-busy")})});
document.addEventListener("keydown",function(ev){var f=ev.key==="Enter"&&ev.target.closest&&ev.target.closest("[data-nx-auth]"),l=f&&f.querySelector("[data-nx-login]");if(l){ev.preventDefault();l.click()}});
addEventListener("online",function(){if(who)pull().then(flush)});
addEventListener("focus",function(){if(CLOUD&&who)pull().then(flush)});
`;

const ROUTER = String.raw`
// Rotas por hash: título, foco no título da tela e topo da página; na nuvem, telas internas exigem conta.
function route(){var id=location.hash.slice(1),sc=id&&document.getElementById(id);if(!sc||!sc.classList.contains("nx-screen"))sc=document.querySelector(".nx-screen[data-default]");if(!sc)return;var a=authScreen();
 if(CLOUD&&a){if(!who&&sc.classList.contains("nx-ws")){NEXT=sc.id;location.replace("#s-"+a.id);return}if(who&&sc.id==="s-"+a.id){var l=sc.querySelector("[data-nx-login]");if(l&&l.getAttribute("href")){location.replace(l.getAttribute("href"));return}}}
 var h=sc.querySelector("h1");document.title=(h?h.textContent.trim()+" — ":"")+D.brand;if(id&&h){h.tabIndex=-1;h.focus({preventScroll:true})}scrollTo(0,0)}
addEventListener("hashchange",route);
addEventListener("storage",function(ev){if(CLOUD&&ev.key===SK){if(dlg){closeForm();dlg.innerHTML="";back=null}SEL={};FILTER={};Q={};CF={};CS={};setWho(readSess());renderAll();sync();route();if(who)pull().then(flush);return}if(ev.key&&ev.key.indexOf(NS)===0){revision++;renderAll();sync();if(CLOUD&&ev.key===qk())flush()}});
if(CLOUD){setWho(readSess());document.querySelectorAll("[data-nx-mode]").forEach(function(b){b.hidden=false})}else authMsg("Prévia local: sem conta real — os dados ficam só neste aparelho.");
setMode(CLOUD&&!who);renderAll();sync();route();if(who)pull().then(flush);document.documentElement.dataset.nxRuntime="1";
`;

export const RUNTIME_VERSION = "nexora.runtime.v2" as const;
const COMPOSITION = `var compositionMetric=${compositionMetric.toString()};` + String.raw`
function composeFields(box,en){var names=[];try{names=JSON.parse(box.dataset.fields||"[]")}catch(_){}return names.map(function(n){return en.fields.filter(function(f){return f.name===n})[0]}).filter(Boolean)}
function composeDl(fs,r){return '<dl class="nx-dl">'+fs.map(function(f){return '<div data-type="'+esc(f.type)+'"><dt>'+esc(f.label)+'</dt><dd>'+(f.type==='status'&&r[f.name]!=null&&r[f.name]!==''?'<span class="nx-badge">'+esc(show(f,r[f.name]))+'</span>':esc(show(f,r[f.name])))+'</dd></div>'}).join('')+'</dl>'}
function renderCompositionRecords(box,en,rows){var target=box.querySelector('[data-nx-compose-records]');if(!target)return;target.hidden=!rows.length;var sc=box.closest('.nx-screen'),scope=sc.id,fs=composeFields(target,en),hasInspector=!!sc.querySelector('[data-nx-inspector]');var current=rows.filter(function(r){return r.id===CS[scope]})[0]||rows[0];CS[scope]=current?current.id:null;
 target.innerHTML=rows.map(function(r){return '<article class="nx-synth-record" aria-current="'+(hasInspector&&r.id===CS[scope])+'"><header>'+(hasInspector?'<button class="nx-btn nx-btn-ghost nx-inspect-trigger" type="button" data-nx-inspect="'+en.slug+'" data-record="'+esc(r.id)+'"><span>'+esc(titleOf(en,r))+'</span><span aria-hidden="true">↗</span></button>':'<strong>'+esc(titleOf(en,r))+'</strong>')+'</header>'+composeDl(fs,r)+'<footer class="nx-synth-actions">'+moves(en,r)+acts(en.slug,r.id)+'</footer></article>'}).join('')}
function renderCompositions(){document.querySelectorAll('[data-nx-metric]').forEach(function(el){var m;try{m=JSON.parse(el.dataset.nxMetric)}catch(_){return}var value=compositionMetric(m,store.list(m.entity));el.textContent=value===null?'—':new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(value)});
 document.querySelectorAll('[data-nx-inspector]').forEach(function(box){var en=ent(box.dataset.nxInspector);if(!en)return;var sc=box.closest('.nx-screen'),list=sc.querySelector('[data-nx-list]'),rows=list?rowsOf(en.slug,list):store.list(en.slug),r=rows.filter(function(r){return r.id===CS[sc.id]})[0]||rows[0];if(!r){box.innerHTML='<p class="nx-sub">Nenhum registro selecionado</p>';return}CS[sc.id]=r.id;box.innerHTML='<header><h2>'+esc(titleOf(en,r))+'</h2></header>'+composeDl(composeFields(box,en),r)+acts(en.slug,r.id)});
 document.querySelectorAll('[data-nx-facet]').forEach(function(t){var sc=t.closest('.nx-screen'),scope=sc&&sc.id.slice(2),v=(CF[scope]||{})[t.dataset.field]||'';t.setAttribute('aria-pressed',String(v===t.dataset.value))})}
document.addEventListener('click',function(ev){var t=ev.target.closest&&ev.target.closest('[data-nx-facet],[data-nx-inspect]');if(!t)return;var sc=t.closest('.nx-screen');if(!sc)return;if(t.dataset.nxFacet){var scope=sc.id.slice(2);CF[scope]=CF[scope]||{};CF[scope][t.dataset.field]=t.dataset.value;renderAll();return}CS[sc.id]=t.dataset.record;renderAll();var inspector=sc.querySelector('[data-nx-inspector]');if(inspector){inspector.tabIndex=-1;inspector.focus({preventScroll:true});if(matchMedia('(max-width:860px)').matches)inspector.scrollIntoView({block:'start',behavior:'auto'})}});
`;
export const SAAS_RUNTIME = `(function(){"use strict";${STORE}${FORMAT}${VALIDATE}${RENDER}${COMPOSITION}${DRAWER}${CLOUD_JS}${ROUTER}})();`;
