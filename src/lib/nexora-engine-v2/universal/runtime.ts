/**
 * Block 3: the single allowlisted browser script of the universal compiler.
 * Constant text — project data only reaches it through the escaped `#nx-data` JSON.
 * Local-first: orders, booking requests, records and routine stay on the device, scoped by project key.
 * It never marks an order as paid, never calls the network and never builds markup from strings.
 */
import { PIX_JS, QR_JS } from "../pix";

/** Existing Pix payload + QR drawer, emitted only on screens that received a Pix key. */
export const UNIVERSAL_PIX_RUNTIME = `${QR_JS}\n${PIX_JS}`;

export const UNIVERSAL_RUNTIME = String.raw`(function(){"use strict";
var N=document.getElementById("nx-data");if(!N)return;
var M;try{M=JSON.parse(N.textContent||"")}catch(_){return}
if(!M||M.mode!=="runtime_local"||!M.project||!/^[a-z0-9_-]{1,64}$/.test(String(M.project.key||"")))return;
var D=M.data||{},P=M.project,NS="nxu:"+P.key+":",mem={},volatile={},doc=document,main=doc.querySelector("main"),views=[],brand=String(D.brand||"");
var own=function(o,k){return Object.prototype.hasOwnProperty.call(o,k)};
function arr(v){return Array.isArray(v)?v:[]}
function load(k,f){if(own(volatile,k))return mem[k];var r=null;try{r=localStorage.getItem(NS+k)}catch(_){r=null}
if(r==null)return own(mem,k)?mem[k]:f;try{var v=JSON.parse(r);return v==null?f:v}catch(_){return f}}
function refresh(){views.forEach(function(f){try{f()}catch(_){}})}
function save(k,v){mem[k]=v;try{localStorage.setItem(NS+k,JSON.stringify(v));delete volatile[k]}catch(_){volatile[k]=1}refresh()}
function h(t,a,c){var e=doc.createElement(t),k;if(a)for(k in a)if(own(a,k)){if(k==="text")e.textContent=String(a[k]);else if(a[k]===true)e.setAttribute(k,"");else if(a[k]!==false&&a[k]!=null)e.setAttribute(k,String(a[k]))}arr(c).forEach(function(x){if(x)e.appendChild(x)});return e}
function clear(e){while(e.firstChild)e.removeChild(e.firstChild)}
function brl(c){return(c/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}
function pad(n){return(n<10?"0":"")+n}
function today(){var d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function nowTime(){var d=new Date();return pad(d.getHours())+":"+pad(d.getMinutes())}
function brDate(s){return s.slice(8,10)+"/"+s.slice(5,7)+"/"+s.slice(0,4)}
function uid(p){return p+Date.now().toString(36).toUpperCase()+Math.floor(Math.random()*1296).toString(36).toUpperCase()}
var live=h("p",{"class":"nu-status",role:"status","aria-live":"polite"});if(main)main.appendChild(live);
function say(t){live.textContent=t+(Object.keys(volatile).length?" Atenção: o aparelho bloqueou o armazenamento. Os dados desta sessão se perderão ao fechar ou recarregar.":"")}
function view(m,build){views.push(function(){var a=doc.activeElement,k=a&&m.contains(a)?a.getAttribute("data-k"):null;clear(m);build(m);if(k){var n=m.querySelectorAll("[data-k]");for(var i=0;i<n.length;i++)if(n[i].getAttribute("data-k")===k){n[i].focus();break}}})}
function has(c){return arr(M.bindings).some(function(b){return b&&b.capability===c})}
function mount(n){return doc.querySelector('[data-nx-mount="'+n+'"]')}
function waNumber(){var n=String(D.whatsapp||"").replace(/\D/g,"");return /^55\d{10,11}$/.test(n)?n:""}
function openWa(t){window.open("https://wa.me/"+waNumber()+"?text="+encodeURIComponent(t),"_blank","noopener,noreferrer")}
var dlg=null;
function closeModal(){if(!dlg)return;try{dlg.close()}catch(_){}if(dlg.parentNode)dlg.parentNode.removeChild(dlg);dlg=null}
function modal(title,build){closeModal();dlg=h("dialog",{"class":"nu-dialog","aria-label":title});dlg.appendChild(h("h3",{text:title}));build(dlg);var x=h("button",{type:"button","class":"nu-ghost","data-nx-close":true,text:"Fechar"});x.onclick=closeModal;dlg.appendChild(x);doc.body.appendChild(dlg);try{dlg.showModal()}catch(_){dlg.setAttribute("open","")}}
function totalRow(c){return h("p",{"class":"nu-total"},[h("span",{text:"Total"}),h("strong",{"data-nx-total":true,text:brl(c)})])}

/* Commerce: prices always come from the compiled catalog, never from storage or the page. */
var CAT={};arr(D.catalog).forEach(function(i){if(i&&typeof i.id==="string")CAT["$"+i.id]=i});
function cart(){var seen={};return arr(load("cart",[])).filter(function(l){if(!l||typeof l.id!=="string"||!own(CAT,"$"+l.id)||own(seen,"$"+l.id))return false;if(typeof l.q!=="number"||l.q<1||l.q>99||l.q!==Math.floor(l.q))return false;seen["$"+l.id]=1;return true}).slice(0,200).map(function(l){return{id:l.id,q:l.q}})}
function lines(){return cart().map(function(l){var i=CAT["$"+l.id];return{id:l.id,title:String(i.title),q:l.q,cents:typeof i.cents==="number"&&i.cents>=0&&i.cents===Math.floor(i.cents)?i.cents:null}})}
function total(L){return L.reduce(function(s,x){return s+(x.cents==null?0:x.cents*x.q)},0)}
function qty(id){var q=0;cart().forEach(function(l){if(l.id===id)q=l.q});return q}
function setQty(id,q){var c=cart(),f=null;c.forEach(function(l){if(l.id===id)f=l});q=Math.max(0,Math.min(99,q));if(f)f.q=q;else if(q>0)c.push({id:id,q:q});save("cart",c.filter(function(l){return l.q>0}))}
function orders(){return arr(load("orders",[])).filter(function(o){return o&&typeof o.id==="string"&&typeof o.total==="number"})}
function place(status){var L=lines();if(!L.length)return null;var o={id:uid("P"),items:L,total:total(L),status:status,at:Date.now()},O=orders();O.push(o);save("orders",O.slice(-50));save("cart",[]);return o}
function orderText(o){return"Pedido "+o.id+(brand?" — "+brand:"")+"\n"+o.items.map(function(x){return x.q+"x "+x.title+" — "+(x.cents==null?"A combinar":brl(x.cents*x.q))}).join("\n")+"\nTotal: "+brl(o.total)}
function payPix(){var L=lines(),t=total(L),code="";if(!L.length||t<=0||L.some(function(x){return x.cents==null}))return;try{code=String(window.NXPIX(D.pixKey,brand,"BRASIL",t/100)||"")}catch(_){code=""}
if(!code){say("Não foi possível gerar o código Pix. O pedido não foi registrado.");return}
var o=place("aguardando pagamento");if(!o)return;
modal("Pague com Pix",function(d){d.appendChild(totalRow(o.total));var svg="";try{svg=String(window.NXQR(code)||"")}catch(_){svg=""}
if(svg){try{var parsed=new DOMParser().parseFromString(svg,"image/svg+xml").documentElement;if(parsed&&String(parsed.nodeName).toLowerCase()==="svg"){var box=h("div",{"class":"nu-qr"});box.appendChild(doc.importNode(parsed,true));d.appendChild(box)}}catch(_){}}
var ta=h("textarea",{readonly:true,rows:"4","aria-label":"Código Pix copia e cola","data-nx-pix":true});ta.value=code;d.appendChild(ta);
var c=h("button",{type:"button",text:"Copiar código Pix"});c.onclick=function(){try{navigator.clipboard.writeText(code).then(function(){say("Código Pix copiado.")},function(){ta.select()})}catch(_){ta.select()}};d.appendChild(c);
d.appendChild(h("p",{"class":"nu-empty",text:"Pedido "+o.id+" aguardando pagamento. Este aparelho não confirma pagamentos: a confirmação é feita por "+(brand||"quem vende")+"."}))});
say("Pedido "+o.id+" aguardando pagamento.")}
function checkout(){var L=lines();if(!L.length)return;var t=total(L),W=waNumber(),pix=typeof D.pixKey==="string"&&D.pixKey!==""&&t>0&&!L.some(function(x){return x.cents==null})&&typeof window.NXPIX==="function";
modal("Finalizar pedido",function(d){var ul=h("ul");L.forEach(function(x){ul.appendChild(h("li",{text:x.q+"x "+x.title+" — "+(x.cents==null?"A combinar":brl(x.cents*x.q))}))});d.appendChild(ul);d.appendChild(totalRow(t));
if(pix){var b=h("button",{type:"button","data-nx-pay":"pix",text:"Pagar com Pix"});b.onclick=payPix;d.appendChild(b)}
if(W){var w=h("button",{type:"button","data-nx-pay":"whatsapp",text:"Enviar pedido pelo WhatsApp"});w.onclick=function(){var o=place("enviado pelo WhatsApp");if(!o)return;openWa(orderText(o));closeModal();say("Pedido "+o.id+" enviado pelo WhatsApp. O pagamento é combinado na conversa.")};d.appendChild(w)}
if(!pix&&!W){var s=h("button",{type:"button","data-nx-pay":"local",text:"Registrar pedido"});s.onclick=function(){var o=place("registrado neste aparelho");if(!o)return;closeModal();say("Pedido "+o.id+" registrado só neste aparelho. Nenhum pagamento foi feito e a loja ainda não recebe pedidos por aqui.")};d.appendChild(s)}})}
var cartMount=mount("cart");
if(cartMount&&has("commerce.cart")){Array.prototype.forEach.call(doc.querySelectorAll('[data-nx-action="add_cart"]'),function(b){var id=b.getAttribute("data-nx-id");if(!id||!own(CAT,"$"+id))return;b.removeAttribute("disabled");b.onclick=function(){setQty(id,qty(id)+1);say(String(CAT["$"+id].title)+" adicionado ao carrinho.")}});
view(cartMount,function(m){var L=lines();if(!L.length){m.appendChild(h("p",{"class":"nu-empty",text:"Seu carrinho está vazio."}));return}
var ul=h("ul",{"class":"nu-lines"});L.forEach(function(x){var minus=h("button",{type:"button","data-k":"m"+x.id,"aria-label":"Diminuir "+x.title,text:"−"}),plus=h("button",{type:"button","data-k":"p"+x.id,"aria-label":"Aumentar "+x.title,text:"+"}),rm=h("button",{type:"button","class":"nu-ghost","data-k":"r"+x.id,"aria-label":"Remover "+x.title,text:"Remover"});
minus.onclick=function(){setQty(x.id,x.q-1)};plus.onclick=function(){setQty(x.id,x.q+1)};rm.onclick=function(){setQty(x.id,0)};
ul.appendChild(h("li",{"class":"nu-line","data-nx-line":x.id},[h("span",{"class":"nu-line-t",text:x.title}),h("span",{"class":"nu-qty"},[minus,h("span",{"data-nx-qty":true,text:String(x.q)}),plus]),h("strong",{text:x.cents==null?"A combinar":brl(x.cents*x.q)}),rm]))});
m.appendChild(ul);m.appendChild(totalRow(total(L)));
if(L.some(function(x){return x.cents==null}))m.appendChild(h("p",{"class":"nu-empty",text:"Itens sem preço informado são combinados diretamente e não entram no total."}));
var go=h("button",{type:"button","data-k":"checkout","data-nx-action":"checkout",text:"Finalizar pedido"});go.onclick=checkout;m.appendChild(go)})}

/* Booking: a request on this device. Availability across clients belongs to the server channel. */
function bookings(){return arr(load("bookings",[])).filter(function(b){return b&&typeof b.id==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(String(b.date))&&/^\d{2}:\d{2}$/.test(String(b.time))})}
var bookMount=mount("booking");
if(bookMount&&has("booking.services")){clear(bookMount);var SV=arr(D.services).filter(function(s){return s&&typeof s.id==="string"}),sel=null,form=h("form",{novalidate:true,"class":"nu-form"});
if(SV.length){sel=h("select",{id:"nx_bk_service",name:"service"});SV.forEach(function(s){sel.appendChild(h("option",{value:s.id,text:String(s.title)+(typeof s.cents==="number"?" · "+brl(s.cents):"")}))});form.appendChild(h("label",{"for":"nx_bk_service",text:"Serviço"}));form.appendChild(sel)}
var dt=h("input",{type:"date",id:"nx_bk_date",name:"date",min:today(),required:true}),tm=h("input",{type:"time",id:"nx_bk_time",name:"time",required:true});
form.appendChild(h("label",{"for":"nx_bk_date",text:"Data"}));form.appendChild(dt);form.appendChild(h("label",{"for":"nx_bk_time",text:"Horário"}));form.appendChild(tm);
form.appendChild(h("button",{type:"submit","data-nx-action":"book_slot",text:"Solicitar horário"}));
form.onsubmit=function(ev){ev.preventDefault();var d=String(dt.value||""),t=String(tm.value||"").slice(0,5),bad=function(c,m){c.setAttribute("aria-invalid","true");say(m);c.focus()};dt.removeAttribute("aria-invalid");tm.removeAttribute("aria-invalid");
if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||d<today())return bad(dt,"Escolha uma data a partir de hoje.");
if(!/^\d{2}:\d{2}$/.test(t)||(d===today()&&t<=nowTime()))return bad(tm,"Escolha um horário futuro.");
var B=bookings();if(B.some(function(b){return b.date===d&&b.time===t}))return bad(tm,"Você já solicitou este horário.");
var s=null;if(sel)SV.forEach(function(x){if(x.id===sel.value)s=x});
B.push({id:uid("H"),serviceId:s?s.id:null,service:s?String(s.title):null,date:d,time:t,status:"solicitado",at:Date.now()});save("bookings",B.slice(-100));tm.value="";say("Horário solicitado para "+brDate(d)+" às "+t+". Ainda não é uma confirmação.")};
bookMount.appendChild(form);var bl=h("div",{"class":"nu-list"});bookMount.appendChild(bl);
bookMount.appendChild(h("p",{"class":"nu-empty",text:"Pedido de horário, não confirmação: disponibilidade e conflito com outros clientes dependem do serviço de agenda, ainda não conectado."}));
view(bl,function(m){var B=bookings();if(!B.length){m.appendChild(h("p",{"class":"nu-empty",text:"Nenhum horário solicitado neste aparelho."}));return}
var ul=h("ul",{"class":"nu-lines"});B.forEach(function(b){var txt=brDate(b.date)+" às "+b.time+(b.service?" — "+b.service:"")+" — solicitado",kids=[h("span",{"class":"nu-line-t",text:txt})];
if(waNumber()){var w=h("button",{type:"button","class":"nu-ghost","data-k":"w"+b.id,text:"Enviar pelo WhatsApp"});w.onclick=function(){openWa("Quero solicitar um horário"+(brand?" — "+brand:"")+"\n"+(b.service?b.service+"\n":"")+brDate(b.date)+" às "+b.time)};kids.push(w)}
var c=h("button",{type:"button","class":"nu-ghost","data-k":"c"+b.id,text:"Cancelar pedido"});c.onclick=function(){save("bookings",bookings().filter(function(x){return x.id!==b.id}));say("Pedido de horário cancelado.")};kids.push(c);
ul.appendChild(h("li",{"class":"nu-line","data-nx-booking":b.id},kids))});m.appendChild(ul)})}

/* Records: public screens only; values typed and bounded, saved on this device. */
var recMount=mount("records"),E=D.entity;
if(recMount&&has("records.crud")&&E&&/^[a-z][a-z0-9_]{0,39}$/.test(String(E.slug||""))){var fs=recMount.querySelector("fieldset"),btn=recMount.querySelector('[data-nx-action="save_record"]'),RK="rec:"+E.slug,F=arr(E.fields).filter(function(f){return f&&typeof f.name==="string"}),ctl={};
var recs=function(){return arr(load(RK,[])).filter(function(r){return r&&typeof r.id==="string"&&r.v&&typeof r.v==="object"})};
var show=function(f,v){if(v==null||v==="")return"";if(f.type==="money")return brl(Number(v));if(f.type==="date"&&/^\d{4}-\d{2}-\d{2}$/.test(String(v)))return brDate(String(v));return String(v)};
if(fs&&btn){Array.prototype.forEach.call(fs.querySelectorAll("input,select,textarea"),function(c){ctl["$"+c.name]=c});fs.removeAttribute("disabled");btn.removeAttribute("disabled");
F.forEach(function(f){var c=ctl["$"+f.name];if(c&&f.type==="calc"){c.setAttribute("disabled","");c.setAttribute("placeholder","Cálculo ainda não disponível")}});
btn.onclick=function(){var rec={id:uid("R"),at:Date.now(),v:Object.create(null)},bad=null;
F.forEach(function(f){var c=ctl["$"+f.name];if(!c||f.type==="calc")return;c.removeAttribute("aria-invalid");var raw=String(c.value||"").trim(),err="";
if(!raw){if(f.required)err="é obrigatório"}
else if(f.type==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw))err="precisa ser um e-mail válido";
else if(f.type==="phone"&&!/^\d{10,13}$/.test(raw.replace(/\D/g,"")))err="precisa ter DDD e número";
else if((f.type==="number"||f.type==="money")&&!isFinite(Number(raw)))err="precisa ser um número";
else if(f.type==="money"&&Number(raw)<0)err="não pode ser negativo";
else if(f.type==="money"&&!Number.isSafeInteger(Math.round(Number(raw)*100)))err="excede o limite numérico seguro";
else if(f.type==="number"&&Math.abs(Number(raw))>Number.MAX_SAFE_INTEGER)err="excede o limite numérico seguro";
else if(raw.length>2000)err="excede 2.000 caracteres";
if(err){c.setAttribute("aria-invalid","true");if(!bad)bad={c:c,m:String(f.label)+" "+err+"."};return}
if(raw)rec.v[f.name]=f.type==="money"?Math.round(Number(raw)*100):f.type==="number"?Number(raw):raw.slice(0,2000)});
if(bad){say(bad.m);bad.c.focus();return}
if(!Object.keys(rec.v).length){say("Preencha ao menos um campo.");return}
var R=recs();R.push(rec);save(RK,R.slice(-500));F.forEach(function(f){var c=ctl["$"+f.name];if(c&&f.type!=="calc"&&c.tagName!=="SELECT")c.value=""});say(String(E.singular||"Registro")+" salvo neste aparelho.")};
var old=recMount.querySelector(".nu-empty");if(old)recMount.removeChild(old);var rl=h("div",{"class":"nu-list"});recMount.appendChild(rl);
recMount.appendChild(h("p",{"class":"nu-empty",text:"Registros salvos só neste aparelho; a conta e o armazenamento protegido ainda não estão conectados."}));
var armed=null;
view(rl,function(m){var R=recs();if(!R.length){m.appendChild(h("p",{"class":"nu-empty",text:"Nenhum registro neste aparelho."}));return}
var ul=h("ul",{"class":"nu-lines"});R.forEach(function(r){var dl=h("dl",{"class":"nu-line-t"});F.forEach(function(f){var t=own(r.v,f.name)?show(f,r.v[f.name]):"";if(!t)return;dl.appendChild(h("dt",{text:String(f.label)}));dl.appendChild(h("dd",{text:t}))});
var del=h("button",{type:"button","class":"nu-ghost","data-k":"d"+r.id,text:armed===r.id?"Confirmar exclusão":"Excluir"});del.onclick=function(){if(armed!==r.id){armed=r.id;refresh();return}armed=null;save(RK,recs().filter(function(x){return x.id!==r.id}));say("Registro excluído.")};
ul.appendChild(h("li",{"class":"nu-line","data-nx-record":r.id},[dl,del]))});m.appendChild(ul)})}}

/* Routine: one state per local day. */
var rtMount=mount("routine");
if(rtMount&&has("routine.checklist")){var rfs=rtMount.querySelector("fieldset"),boxes=rtMount.querySelectorAll("input[data-task]");
var rstate=function(){var s=load("routine",null),d=today();if(!s||s.day!==d||!s.done||typeof s.done!=="object")return{day:d,done:{}};return{day:d,done:s.done}};
if(rfs&&boxes.length){rfs.removeAttribute("disabled");var prog=rtMount.querySelector(".nu-empty")||rtMount.appendChild(h("p",{"class":"nu-empty"}));prog.setAttribute("data-nx-progress","");
Array.prototype.forEach.call(boxes,function(b){b.onchange=function(){var s=rstate(),k="$"+b.getAttribute("data-task");if(b.checked)s.done[k]=1;else delete s.done[k];save("routine",s)}});
views.push(function(){var s=rstate(),n=0;Array.prototype.forEach.call(boxes,function(b){b.checked=own(s.done,"$"+b.getAttribute("data-task"));if(b.checked)n++});prog.textContent=n+" de "+boxes.length+" concluídas hoje. O histórico de outros dias ainda não é guardado."})}}

/* Dashboard: real counts from this device only. */
var dashMount=mount("dashboard");
if(dashMount&&has("dashboard.metrics")){view(dashMount,function(m){var fam=arr(P.blocks),rows=[];
if(fam.indexOf("commerce")>=0){var O=orders();rows.push(["Pedidos registrados",String(O.length)]);rows.push(["Valor dos pedidos",brl(O.reduce(function(s,o){return s+o.total},0))])}
if(fam.indexOf("booking")>=0)rows.push(["Horários solicitados",String(bookings().length)]);
arr(P.entities).forEach(function(en){if(en&&/^[a-z][a-z0-9_]{0,39}$/.test(String(en.slug||"")))rows.push([String(en.label),String(arr(load("rec:"+en.slug,[])).length)])});
if(fam.indexOf("routine")>=0){var s=load("routine",null),n=s&&s.day===today()&&s.done&&typeof s.done==="object"?Object.keys(s.done).length:0;rows.push(["Atividades concluídas hoje",String(n)])}
if(!rows.length){m.appendChild(h("p",{"class":"nu-empty",text:"Nenhuma fonte de dados nesta versão."}));return}
var dl=h("dl",{"class":"nu-metrics"});rows.forEach(function(r){dl.appendChild(h("div",{"class":"nu-card"},[h("dt",{text:r[0]}),h("dd",{text:r[1]})]))});m.appendChild(dl);
m.appendChild(h("p",{"class":"nu-empty",text:"Contagens reais deste aparelho; nada é estimado."}))})}

window.addEventListener("storage",function(e){if(!e.key||e.key.indexOf(NS)===0)refresh()});
doc.documentElement.setAttribute("data-nx-runtime","ready");refresh();
})();`;
