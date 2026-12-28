/**
 * Block 3: the single allowlisted browser script of the universal compiler.
 * Constant text — project data only reaches it through the escaped `#nx-data` JSON.
 * Local-first: orders, booking requests, records (search, edit, links, table/cards/kanban) and routine stay on the device, scoped by project key.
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
function refresh(){views.forEach(function(f){try{f()}catch(_){}});var data={};arr(P.entities).forEach(function(en){if(en&&SLUG.test(String(en.slug||"")))data[en.slug]=recsOf(en.slug)});doc.dispatchEvent(new CustomEvent("nx-universal-change",{detail:{key:P.key,records:data}}))}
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
/* Variant selectors are presentation-only: they never alter cart lines or financial authority. */
function mountVariantSelectors(){
  Array.prototype.forEach.call(doc.querySelectorAll('[data-nx-action="add_cart"]'),function(button){
    var id=button.getAttribute("data-nx-id"),product=id&&CAT["$"+id],variants=product?arr(product.variants):[];
    if(!product||!variants.length)return;
    var card=button.closest("article");
    if(!card||card.querySelector("[data-nx-variants]"))return;
    var keys=[],seenKeys=Object.create(null);
    variants.forEach(function(v){if(!v||!v.attributes||typeof v.attributes!=="object")return;Object.keys(v.attributes).forEach(function(k){if(typeof v.attributes[k]==="string"&&!own(seenKeys,"$"+k)){seenKeys["$"+k]=1;keys.push(k)}})});
    if(!keys.length)return;
    var controls=h("div",{"class":"nu-variant-selectors","data-nx-variants":id}),selected=Object.create(null),selects=[];
    keys.forEach(function(key){
      var values=[],seenValues=Object.create(null);
      variants.forEach(function(v){var value=v&&v.attributes&&v.attributes[key];if(typeof value==="string"&&!own(seenValues,"$"+value)){seenValues["$"+value]=1;values.push(value)}});
      if(!values.length)return;
      selected[key]=values[0];
      var select=h("select",{"data-nx-variant-attribute":key,"aria-label":key});
      values.forEach(function(value){select.appendChild(h("option",{value:value,text:value}))});
      select.value=selected[key];
      select.onchange=function(){selected[key]=String(select.value);updatePrice()};
      controls.appendChild(h("label",{"class":"nu-variant-field"},[h("span",{text:key}),select]));
      selects.push(select);
    });
    if(!selects.length)return;
    var price=card.querySelector("strong[data-nx-product-price]")||card.querySelector("strong");
    if(!price&&(typeof product.cents==="number"||variants.some(function(v){return v&&typeof v.priceCents==="number"}))){
      price=h("strong",{"data-nx-product-price":true});
      card.insertBefore(price,button);
    }
    if(price)price.setAttribute("data-nx-product-price","");
    function updatePrice(){
      var chosen=null;
      variants.some(function(v){
        if(!v||!v.attributes)return false;
        var matches=keys.every(function(key){return typeof v.attributes[key]==="string"&&v.attributes[key]===selected[key]});
        if(matches){chosen=v;return true}
        return false;
      });
      var cents=chosen&&typeof chosen.priceCents==="number"&&chosen.priceCents>=0&&chosen.priceCents===Math.floor(chosen.priceCents)
        ?chosen.priceCents
        :typeof product.cents==="number"&&product.cents>=0&&product.cents===Math.floor(product.cents)?product.cents:null;
      if(price&&cents!==null)price.textContent=brl(cents);
      if(chosen)card.setAttribute("data-nx-selected-variant",String(chosen.id||""));
      else card.removeAttribute("data-nx-selected-variant");
    }
    card.insertBefore(controls,button);
    updatePrice();
  });
}
mountVariantSelectors();
var commerceCart=D.commerce&&D.commerce.cart||{},maxCartLines=Number.isSafeInteger(commerceCart.maxLines)&&commerceCart.maxLines>0?Math.min(commerceCart.maxLines,200):200,maxQuantityPerLine=Number.isSafeInteger(commerceCart.maxQuantityPerLine)&&commerceCart.maxQuantityPerLine>0?Math.min(commerceCart.maxQuantityPerLine,99):99;
function variantFor(product,variantId){var found=null;if(!product||typeof variantId!=="string"||!variantId)return null;arr(product.variants).some(function(v){if(v&&v.id===variantId){found=v;return true}return false});return found}
function lineKey(id,variantId){return id+(variantId?"__"+variantId:"")}
function cart(){var seen=Object.create(null),out=[];arr(load("cart",[])).forEach(function(l){if(!l||typeof l.id!=="string"||!own(CAT,"$"+l.id))return;var product=CAT["$"+l.id],variantId=typeof l.variantId==="string"&&variantFor(product,l.variantId)?l.variantId:null,key="$"+lineKey(l.id,variantId);if(own(seen,key)||typeof l.q!=="number"||l.q<1||l.q>maxQuantityPerLine||l.q!==Math.floor(l.q)||out.length>=maxCartLines)return;seen[key]=1;out.push({id:l.id,variantId:variantId,q:l.q})});return out}
function lines(){return cart().map(function(l){var i=CAT["$"+l.id],v=variantFor(i,l.variantId),attributes=v&&v.attributes&&typeof v.attributes==="object"?v.attributes:null,attributeText=attributes?Object.keys(attributes).sort().filter(function(k){return typeof attributes[k]==="string"&&attributes[k]!==""}).map(function(k){return k+": "+attributes[k]}).join(", "):"",unit=v&&typeof v.priceCents==="number"&&v.priceCents>=0&&v.priceCents===Math.floor(v.priceCents)?v.priceCents:typeof i.cents==="number"&&i.cents>=0&&i.cents===Math.floor(i.cents)?i.cents:null;return{id:l.id,variantId:l.variantId,key:lineKey(l.id,l.variantId),title:String(i.title)+(attributeText?" — "+attributeText:""),q:l.q,cents:unit}})}
function total(L){return L.reduce(function(s,x){return s+(x.cents==null?0:x.cents*x.q)},0)}
function qty(id,variantId){var q=0;cart().forEach(function(l){if(l.id===id&&(l.variantId||null)===(variantId||null))q=l.q});return q}
function setQty(id,q,variantId){var c=cart(),f=null,product=CAT["$"+id],v=variantFor(product,variantId),validVariant=variantId&&v?variantId:null,key=lineKey(id,validVariant);c.forEach(function(l){if(lineKey(l.id,l.variantId)===key)f=l});q=Math.max(0,Math.min(maxQuantityPerLine,q));if(f){f.q=q}else if(q>0){if(c.length>=maxCartLines){say("O carrinho atingiu o limite de "+maxCartLines+" linhas.");return false}c.push({id:id,variantId:validVariant,q:q})}save("cart",c.filter(function(l){return l.q>0}));return true}
function orders(){return arr(load("orders",[])).filter(function(o){return o&&typeof o.id==="string"&&typeof o.total==="number"})}
var activeShippingMethod=null;
function place(status){var L=lines();if(!L.length)return null;var o={id:uid("P"),items:L,total:total(L),status:status,at:Date.now()};if(activeShippingMethod){o.shippingMethodId=activeShippingMethod.id;o.shippingMethod=activeShippingMethod.label}var O=orders();O.push(o);save("orders",O.slice(-50));save("cart",[]);return o}
function orderText(o){return"Pedido "+o.id+(brand?" — "+brand:"")+"\n"+o.items.map(function(x){return x.q+"x "+x.title+" — "+(x.cents==null?"A combinar":brl(x.cents*x.q))}).join("\n")+"\nTotal: "+brl(o.total)+(o.shippingMethod?"\nFrete selecionado: "+o.shippingMethod:"")}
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
var shipping=D.commerce&&D.commerce.shipping,shippingMethods=shipping&&shipping.enabled===true&&shipping.calculationAuthority==="server"?arr(shipping.methods).filter(function(m){return m&&typeof m.id==="string"&&/^(pac|sedex|fixed|pickup|free)$/.test(m.id)&&typeof m.label==="string"&&m.label.trim()!==""}):[];
activeShippingMethod=shippingMethods.length?{id:shippingMethods[0].id,label:shippingMethods[0].label}:null;
modal("Finalizar pedido",function(d){var ul=h("ul");L.forEach(function(x){ul.appendChild(h("li",{text:x.q+"x "+x.title+" — "+(x.cents==null?"A combinar":brl(x.cents*x.q))}))});d.appendChild(ul);d.appendChild(totalRow(t));
if(shippingMethods.length){var ship=h("div",{"class":"nu-shipping","data-nx-shipping":true}),sel=h("select",{"aria-label":"Método de frete","data-nx-shipping-select":true}),summary=h("p",{"class":"nu-empty","data-nx-shipping-summary":true,text:"Frete selecionado: "+activeShippingMethod.label});shippingMethods.forEach(function(m){sel.appendChild(h("option",{value:m.id,text:m.label}))});sel.value=activeShippingMethod.id;sel.onchange=function(){var chosen=null;shippingMethods.forEach(function(m){if(m.id===sel.value)chosen=m});activeShippingMethod=chosen?{id:chosen.id,label:chosen.label}:null;summary.textContent=activeShippingMethod?"Frete selecionado: "+activeShippingMethod.label:"Nenhum método de frete selecionado"};ship.appendChild(h("label",{"class":"nu-variant-field"},[h("span",{text:"Método de frete"}),sel]));ship.appendChild(summary);d.appendChild(ship)}
if(shipping&&shipping.enabled===true&&shipping.calculationAuthority==="server"&&typeof shipping.freeShippingThresholdCents==="number"&&shipping.freeShippingThresholdCents>=0&&t>=shipping.freeShippingThresholdCents){d.appendChild(h("p",{"class":"nu-empty","data-nx-free-shipping":true,text:"Seu subtotal alcança o limite informado para frete grátis ("+brl(shipping.freeShippingThresholdCents)+"). A elegibilidade e o valor final dependem da confirmação do servidor."}))}
if(pix){var b=h("button",{type:"button","data-nx-pay":"pix",text:"Pagar com Pix"});b.onclick=payPix;d.appendChild(b)}
if(W){var w=h("button",{type:"button","data-nx-pay":"whatsapp",text:"Enviar pedido pelo WhatsApp"});w.onclick=function(){var o=place("enviado pelo WhatsApp");if(!o)return;openWa(orderText(o));closeModal();say("Pedido "+o.id+" enviado pelo WhatsApp. O pagamento é combinado na conversa.")};d.appendChild(w)}
if(!pix&&!W){var s=h("button",{type:"button","data-nx-pay":"local",text:"Registrar pedido"});s.onclick=function(){var o=place("registrado neste aparelho");if(!o)return;closeModal();say("Pedido "+o.id+" registrado só neste aparelho. Nenhum pagamento foi feito e a loja ainda não recebe pedidos por aqui.")};d.appendChild(s)}})}
var cartMount=mount("cart");
if(cartMount&&has("commerce.cart")){Array.prototype.forEach.call(doc.querySelectorAll('[data-nx-action="add_cart"]'),function(b){var id=b.getAttribute("data-nx-id");if(!id||!own(CAT,"$"+id))return;b.removeAttribute("disabled");b.onclick=function(){var card=b.closest("article"),selected=card&&card.getAttribute("data-nx-selected-variant"),product=CAT["$"+id],variant=variantFor(product,selected),variantId=variant?variant.id:null;if(setQty(id,qty(id,variantId)+1,variantId))say(String(CAT["$"+id].title)+(variant&&variant.attributes?" ("+Object.keys(variant.attributes).sort().map(function(k){return k+": "+variant.attributes[k]}).join(", ")+")":"")+" adicionado ao carrinho.")}});
view(cartMount,function(m){var L=lines();if(!L.length){m.appendChild(h("p",{"class":"nu-empty",text:"Seu carrinho está vazio."}));return}
var ul=h("ul",{"class":"nu-lines"});L.forEach(function(x){var minus=h("button",{type:"button","data-k":"m"+x.key,"aria-label":"Diminuir "+x.title,text:"−"}),plus=h("button",{type:"button","data-k":"p"+x.key,"aria-label":"Aumentar "+x.title,text:"+"}),rm=h("button",{type:"button","class":"nu-ghost","data-k":"r"+x.key,"aria-label":"Remover "+x.title,text:"Remover"});
minus.onclick=function(){setQty(x.id,x.q-1,x.variantId)};plus.onclick=function(){setQty(x.id,x.q+1,x.variantId)};rm.onclick=function(){setQty(x.id,0,x.variantId)};
ul.appendChild(h("li",{"class":"nu-line","data-nx-line":x.key},[h("span",{"class":"nu-line-t",text:x.title}),h("span",{"class":"nu-qty"},[minus,h("span",{"data-nx-qty":true,text:String(x.q)}),plus]),h("strong",{text:x.cents==null?"A combinar":brl(x.cents*x.q)}),rm]))});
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

/* Records: management on this device — search, filter, edit, links and views; values typed and bounded. */
var SLUG=/^[a-z][a-z0-9_]{0,39}$/;
function recsOf(slug){return arr(load("rec:"+slug,[])).filter(function(r){return r&&typeof r.id==="string"&&r.v&&typeof r.v==="object"})}
function entInfo(slug){var f=null;arr(P.entities).forEach(function(en){if(en&&en.slug===slug)f=en});return f}
function titleOf(slug,r){var en=entInfo(slug),k=en&&typeof en.title==="string"?en.title:"",v=k&&own(r.v,k)?r.v[k]:null;return v==null||v===""?r.id:String(v)}
var recMount=mount("records"),E=D.entity;
if(recMount&&has("records.crud")&&E&&SLUG.test(String(E.slug||""))){var fs=recMount.querySelector("fieldset"),btn=recMount.querySelector('[data-nx-action="save_record"]'),box=recMount.querySelector("details"),RK="rec:"+E.slug,F=arr(E.fields).filter(function(f){return f&&typeof f.name==="string"}),ctl={},REL={},G=null,VIEW=String(E.view||"cards"),editing=null,armed=null,q="",flt="";
arr(E.relations).forEach(function(r){if(r&&typeof r.field==="string"&&SLUG.test(String(r.target||"")))REL["$"+r.field]=String(r.target)});
F.forEach(function(f){if(f.name===E.group&&arr(f.options).length)G=f});
var recs=function(){return recsOf(E.slug)};
var show=function(f,v){if(v==null||v==="")return"";var t=REL["$"+f.name];if(t){var hit=null;recsOf(t).forEach(function(x){if(x.id===v)hit=x});return hit?titleOf(t,hit):"(registro removido)"}
if(f.type==="money")return brl(Number(v));if(f.type==="date"&&/^\d{4}-\d{2}-\d{2}$/.test(String(v)))return brDate(String(v));return String(v)};
var val=function(r,f){return own(r.v,f.name)?show(f,r.v[f.name]):""};
if(fs&&btn){Array.prototype.forEach.call(fs.querySelectorAll("input,select,textarea"),function(c){ctl["$"+c.name]=c});fs.removeAttribute("disabled");btn.removeAttribute("disabled");
F.forEach(function(f){var c=ctl["$"+f.name];if(c&&f.type==="calc"){c.setAttribute("disabled","");c.setAttribute("placeholder","Cálculo ainda não disponível")}});
var cancel=h("button",{type:"button","class":"nu-ghost",hidden:true,"data-nx-action":"cancel_edit",text:"Cancelar edição"});fs.appendChild(cancel);
var blank=function(){F.forEach(function(f){var c=ctl["$"+f.name];if(!c||f.type==="calc")return;c.removeAttribute("aria-invalid");if(c.tagName!=="SELECT"||own(REL,"$"+f.name))c.value=""})};
var stopEdit=function(){editing=null;btn.textContent="Salvar registro";cancel.setAttribute("hidden","");blank()};
var startEdit=function(r){editing=r.id;armed=null;F.forEach(function(f){var c=ctl["$"+f.name];if(!c||f.type==="calc")return;c.removeAttribute("aria-invalid");var v=own(r.v,f.name)?r.v[f.name]:"";c.value=v===""||v==null?"":f.type==="money"?(Number(v)/100).toFixed(2):String(v)});
btn.textContent="Salvar alterações";cancel.removeAttribute("hidden");if(box)box.setAttribute("open","");refresh();var first=fs.querySelector("input,select,textarea");if(first)first.focus();say("Editando "+titleOf(E.slug,r)+".")};
cancel.onclick=function(){stopEdit();refresh();say("Edição cancelada.")};
/* Links offer only records that exist on this device. */
views.push(function(){F.forEach(function(f){var t=REL["$"+f.name],c=ctl["$"+f.name];if(!t||!c||c.tagName!=="SELECT"||doc.activeElement===c)return;var cur=c.value;clear(c);c.appendChild(h("option",{value:"",text:"Selecione"}));recsOf(t).forEach(function(x){c.appendChild(h("option",{value:x.id,text:titleOf(t,x)}))});c.value=cur;if(c.value!==cur)c.value=""})});
btn.onclick=function(){var v=Object.create(null),bad=null;
F.forEach(function(f){var c=ctl["$"+f.name];if(!c||f.type==="calc")return;c.removeAttribute("aria-invalid");var raw=String(c.value||"").trim(),err="",t=REL["$"+f.name];
if(!raw){if(f.required)err="é obrigatório"}
else if(t){if(!recsOf(t).some(function(x){return x.id===raw}))err="precisa ser um registro existente"}
else if(arr(f.options).length&&arr(f.options).indexOf(raw)<0)err="precisa ser uma das opções"
else if(f.type==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw))err="precisa ser um e-mail válido";
else if(f.type==="phone"&&!/^\d{10,13}$/.test(raw.replace(/\D/g,"")))err="precisa ter DDD e número";
else if((f.type==="number"||f.type==="money")&&!isFinite(Number(raw)))err="precisa ser um número";
else if(f.type==="money"&&Number(raw)<0)err="não pode ser negativo";
else if(f.type==="money"&&!Number.isSafeInteger(Math.round(Number(raw)*100)))err="excede o limite numérico seguro";
else if(f.type==="number"&&Math.abs(Number(raw))>Number.MAX_SAFE_INTEGER)err="excede o limite numérico seguro";
else if(raw.length>2000)err="excede 2.000 caracteres";
if(err){c.setAttribute("aria-invalid","true");if(!bad)bad={c:c,m:String(f.label)+" "+err+"."};return}
if(raw)v[f.name]=f.type==="money"?Math.round(Number(raw)*100):f.type==="number"?Number(raw):raw.slice(0,2000)});
if(bad){if(box)box.setAttribute("open","");say(bad.m);bad.c.focus();return}
if(!Object.keys(v).length){say("Preencha ao menos um campo.");return}
var R=recs(),was=editing;
if(was){var hit=false;R.forEach(function(r){if(r.id===was){r.v=v;r.up=Date.now();hit=true}});if(!hit){stopEdit();refresh();say("Este registro não existe mais neste aparelho.");return}}
else R.push({id:uid("R"),at:Date.now(),v:v});
stopEdit();if(box)box.removeAttribute("open");save(RK,R.slice(-500));say(String(E.singular||"Registro")+(was?" atualizado":" salvo")+" neste aparelho.")};
var old=recMount.querySelector(".nu-empty");if(old)recMount.removeChild(old);
if(box&&!recs().length)box.setAttribute("open","");
var tools=h("div",{"class":"nu-tools"}),qi=h("input",{type:"search",placeholder:"Buscar","aria-label":"Buscar em "+String(E.label||E.singular||"registros"),"data-nx-search":true}),cnt=h("p",{"data-nx-count":true});
qi.oninput=function(){q=String(qi.value||"").toLowerCase().slice(0,200);refresh()};tools.appendChild(qi);
if(G){var fl=h("select",{"aria-label":"Filtrar por "+String(G.label),"data-nx-filter":true},[h("option",{value:"",text:String(G.label)+": todos"})]);arr(G.options).forEach(function(o){fl.appendChild(h("option",{value:String(o),text:String(o)}))});fl.onchange=function(){flt=String(fl.value||"");refresh()};tools.appendChild(fl)}
tools.appendChild(cnt);recMount.appendChild(tools);
var rl=h("div",{"class":"nu-list"});recMount.appendChild(rl);
recMount.appendChild(h("p",{"class":"nu-empty",text:"Registros salvos só neste aparelho; a conta e o armazenamento protegido ainda não estão conectados."}));
/* Deleting respects links: "restrict" refuses, "set_null" clears the link in the other cadastro. */
var remove=function(r){var blocked="",clearing=[];arr(P.refs).forEach(function(ref){if(!ref||ref.target!==E.slug||!SLUG.test(String(ref.from||""))||typeof ref.field!=="string")return;var L=recsOf(ref.from);if(!L.some(function(x){return own(x.v,ref.field)&&x.v[ref.field]===r.id}))return;if(ref.onDelete==="restrict"){var en=entInfo(ref.from);if(!blocked)blocked=String(en?en.label:ref.from)}else clearing.push({ref:ref,L:L})});
if(blocked){armed=null;refresh();say("Não é possível excluir: há registros de "+blocked+" ligados a este.");return}
clearing.forEach(function(x){x.L.forEach(function(y){if(own(y.v,x.ref.field)&&y.v[x.ref.field]===r.id)delete y.v[x.ref.field]});save("rec:"+x.ref.from,x.L)});
if(editing===r.id)stopEdit();armed=null;save(RK,recs().filter(function(x){return x.id!==r.id}));say("Registro excluído.")};
var acts=function(r){var name=titleOf(E.slug,r),del=h("button",{type:"button","class":"nu-ghost","data-k":"d"+r.id,"data-nx-del":true,"aria-label":(armed===r.id?"Confirmar exclusão de ":"Excluir ")+name,text:armed===r.id?"Confirmar exclusão":"Excluir"}),ed=h("button",{type:"button","class":"nu-ghost","data-k":"e"+r.id,"data-nx-edit":true,"aria-label":"Editar "+name,text:"Editar"});
del.onclick=function(){if(armed!==r.id){armed=r.id;refresh();return}remove(r)};ed.onclick=function(){startEdit(r)};return[del,ed]};
var cell=function(f,r){var t=val(r,f);return f===G&&t?h("span",{"class":"nu-pill",text:t}):doc.createTextNode(t)};
var move=function(r,to){var R=recs();R.forEach(function(x){if(x.id===r.id){x.v[G.name]=to;x.up=Date.now()}});save(RK,R);say(titleOf(E.slug,r)+" movido para "+to+".")};
view(rl,function(m){var R=recs(),S=R.filter(function(r){if(flt&&G&&String(own(r.v,G.name)?r.v[G.name]:"")!==flt)return false;return!q||F.some(function(f){return val(r,f).toLowerCase().indexOf(q)>=0})});
cnt.textContent=!R.length?"":S.length===R.length?R.length+(R.length===1?" registro":" registros"):S.length+" de "+R.length;
if(!R.length){m.appendChild(h("p",{"class":"nu-empty",text:"Nenhum registro neste aparelho."}));return}
if(!S.length){m.appendChild(h("p",{"class":"nu-empty",text:"Nenhum registro corresponde à busca."}));return}
if(VIEW==="kanban"&&G){var board=h("div",{"class":"nu-board"}),ops=arr(G.options).map(String),cols=ops.concat(S.some(function(r){return ops.indexOf(String(own(r.v,G.name)?r.v[G.name]:""))<0})?[""]:[]);
cols.forEach(function(o){var col=h("section",{"class":"nu-col","data-nx-col":o},[h("h3",{text:(o||"Sem "+String(G.label).toLowerCase())})]),n=0;
S.forEach(function(r){var cur=String(own(r.v,G.name)?r.v[G.name]:"");if((ops.indexOf(cur)<0?"":cur)!==o)return;n++;var dl=h("dl",{"class":"nu-line-t"});F.forEach(function(f){if(f===G||f.name===(entInfo(E.slug)||{}).title)return;var t=val(r,f);if(!t)return;dl.appendChild(h("dt",{text:String(f.label)}));dl.appendChild(h("dd",{text:t}))});
var i=ops.indexOf(cur),nav=[];if(i>0){var back=h("button",{type:"button","class":"nu-ghost","data-k":"b"+r.id,"aria-label":"Mover "+titleOf(E.slug,r)+" para "+ops[i-1],text:"← "+ops[i-1]});back.onclick=function(){move(r,ops[i-1])};nav.push(back)}
if(i<ops.length-1){var to=ops[i+1],fw=h("button",{type:"button","class":"nu-ghost","data-k":"f"+r.id,"aria-label":"Mover "+titleOf(E.slug,r)+" para "+to,text:to+" →"});fw.onclick=function(){move(r,to)};nav.push(fw)}
col.appendChild(h("article",{"class":"nu-card","data-nx-record":r.id},[h("h4",{text:titleOf(E.slug,r)}),dl,h("div",{"class":"nu-acts"},acts(r).concat(nav))]))});
col.firstChild.textContent+=" · "+n;board.appendChild(col)});m.appendChild(board)}
else if(VIEW==="table"){var C=F.filter(function(f){return f.type!=="longtext"}).slice(0,6),head=h("tr");C.forEach(function(f){head.appendChild(h("th",{scope:"col",text:String(f.label)}))});head.appendChild(h("th",{scope:"col",text:"Ações"}));
var tb=h("tbody");S.forEach(function(r){var tr=h("tr",{"data-nx-record":r.id});C.forEach(function(f){tr.appendChild(h("td",null,[cell(f,r)]))});tr.appendChild(h("td",null,acts(r)));tb.appendChild(tr)});
m.appendChild(h("div",{"class":"nu-table-wrap"},[h("table",null,[h("thead",null,[head]),tb])]))}
else{var ul=h("ul",{"class":"nu-lines"});S.forEach(function(r){var dl=h("dl",{"class":"nu-line-t"});F.forEach(function(f){var t=val(r,f);if(!t)return;dl.appendChild(h("dt",{text:String(f.label)}));dl.appendChild(h("dd",null,[cell(f,r)]))});
ul.appendChild(h("li",{"class":"nu-line","data-nx-record":r.id},[dl].concat(acts(r))))});m.appendChild(ul)}
F.forEach(function(f){if(f.type!=="money")return;var sum=0;S.forEach(function(r){var x=own(r.v,f.name)?r.v[f.name]:null;if(typeof x==="number"&&isFinite(x))sum+=x});m.appendChild(h("p",{"class":"nu-total","data-nx-sum":f.name},[h("span",{text:"Total de "+String(f.label)+(S.length===R.length?"":" (filtrado)")}),h("strong",{text:brl(sum)})]))})})}}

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
var bars=[];arr(P.entities).forEach(function(en){if(!en||!/^[a-z][a-z0-9_]{0,39}$/.test(String(en.slug||"")))return;var L=arr(load("rec:"+en.slug,[])).filter(function(r){return r&&r.v&&typeof r.v==="object"});rows.push([String(en.label),String(L.length)]);if(!L.length)return;
arr(en.money).forEach(function(f){if(!f||typeof f.name!=="string")return;var sum=0;L.forEach(function(r){var x=own(r.v,f.name)?r.v[f.name]:null;if(typeof x==="number"&&isFinite(x))sum+=x});rows.push([String(f.label)+" · "+String(en.label),brl(sum)])});
if(en.status&&typeof en.status.name==="string"&&arr(en.status.options).length)bars.push({t:String(en.label)+" por "+String(en.status.label).toLowerCase(),n:L.length,o:arr(en.status.options).map(function(o){return[String(o),L.filter(function(r){return own(r.v,en.status.name)&&String(r.v[en.status.name])===String(o)}).length]})})});
if(fam.indexOf("routine")>=0){var s=load("routine",null),n=s&&s.day===today()&&s.done&&typeof s.done==="object"?Object.keys(s.done).length:0;rows.push(["Atividades concluídas hoje",String(n)])}
if(!rows.length){m.appendChild(h("p",{"class":"nu-empty",text:"Nenhuma fonte de dados nesta versão."}));return}
var dl=h("dl",{"class":"nu-metrics"});rows.forEach(function(r){dl.appendChild(h("div",{"class":"nu-card"},[h("dt",{text:r[0]}),h("dd",{text:r[1]})]))});m.appendChild(dl);
bars.forEach(function(b){var box=h("div",{"class":"nu-card nu-bars","data-nx-bars":true},[h("h3",{text:b.t})]);b.o.forEach(function(o){box.appendChild(h("div",null,[h("span",{text:o[0]}),h("strong",{text:String(o[1])}),h("progress",{max:String(b.n),value:String(o[1]),"aria-label":o[0]})]))});m.appendChild(box)});
m.appendChild(h("p",{"class":"nu-empty",text:"Contagens reais deste aparelho; nada é estimado."}))})}

window.addEventListener("storage",function(e){if(!e.key||e.key.indexOf(NS)===0)refresh()});
doc.documentElement.setAttribute("data-nx-runtime","ready");refresh();
})();`;
