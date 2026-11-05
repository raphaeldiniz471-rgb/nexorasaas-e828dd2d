/**
 * Checkout nativo do Camaleão (puro): todo botão data-act (order|plan|reserve) abre uma gaveta
 * com resumo e total; "order" soma na comanda flutuante. Pix (chave do prompt) gera QR + copia e cola
 * no aparelho; sem chave, envia pelo WhatsApp do prompt. Pedido fica salvo como "pendente" — nunca "pago".
 */
const js = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");

/** "R$ 1.234,50" → 1234.5 (0 quando não há valor). */
export function parsePriceBRL(s: string): number {
  const m = String(s || "").match(/(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{1,2}))?/);
  if (!m) return 0;
  return Number(m[1].replace(/\./g, "")) + (m[2] ? Number(m[2].padEnd(2, "0")) / 100 : 0);
}

export function checkoutRuntime(wa: string, pixKey: string, brand: string, qrJs: string, pixJs: string): string {
  const css = `<style id="nx-ck-css">.nx-bar{position:fixed;left:12px;right:12px;bottom:84px;z-index:60;display:none;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-radius:16px;background:var(--p);color:#fff;font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,.35);border:0;font:inherit;cursor:pointer}.nx-bar.on{display:flex}.nx-sh{position:fixed;inset:0;z-index:70;display:none;background:rgba(0,0,0,.55)}.nx-sh.on{display:block}.nx-pn{position:absolute;left:0;right:0;bottom:0;max-height:88vh;overflow:auto;padding:18px 18px 28px;border-radius:22px 22px 0 0;background:var(--bg);color:inherit;border-top:1px solid var(--bd)}.nx-pn h3{margin:4px 0 12px;font-size:18px}.nx-ln{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-bottom:1px solid var(--bd)}.nx-ln b{flex:1;font-size:14px}.nx-q{display:flex;align-items:center;gap:8px}.nx-q button{width:30px;height:30px;border-radius:50%;border:1px solid var(--bd);background:var(--sf);color:inherit;font:inherit;cursor:pointer}.nx-tt{display:flex;justify-content:space-between;margin:14px 0;font-size:17px;font-weight:800}.nx-bt{display:block;width:100%;margin-top:10px;padding:14px;border-radius:14px;border:0;font:inherit;font-weight:700;cursor:pointer;background:var(--p);color:#fff}.nx-bt.alt{background:var(--sf);color:inherit;border:1px solid var(--bd)}.nx-qr{background:#fff;border-radius:14px;padding:10px;max-width:220px;margin:10px auto}.nx-qr svg{width:100%;height:auto;display:block}.nx-cd{width:100%;font:12px monospace;padding:10px;border-radius:10px;border:1px solid var(--bd);background:var(--sf);color:inherit;word-break:break-all}.nx-nt{font-size:12px;opacity:.7;margin-top:8px;text-align:center}</style>`;
  const html = `<button class="nx-bar" id="nx-bar" type="button"><span id="nx-bar-n"></span><span id="nx-bar-t"></span></button><div class="nx-sh" id="nx-sh" role="dialog" aria-modal="true"><div class="nx-pn" id="nx-pn"></div></div>`;
  const run = `(function(){var W=${js(wa)},PK=${js(pixKey)},BR=${brand ? "(document.title||'').split(/\\s[|·–-]\\s/)[0]" : "''"},T=document.getElementById('nx-toast'),SH=document.getElementById('nx-sh'),PN=document.getElementById('nx-pn'),BAR=document.getElementById('nx-bar'),KC='nx-cart',KO='nx-orders',cur=null;
function e(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function num(s){var m=String(s||'').match(/(\\d{1,3}(?:\\.\\d{3})*|\\d+)(?:,(\\d{1,2}))?/);if(!m)return 0;return Number(m[1].replace(/\\./g,''))+(m[2]?Number((m[2]+'0').slice(0,2))/100:0)}
function brl(n){return n>0?n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'A combinar'}
function ld(k){try{return JSON.parse(localStorage.getItem(k)||'[]')}catch(_){return[]}}function sv(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(_){}}
function toast(t){if(!T)return;T.textContent=t;T.classList.add('on');setTimeout(function(){T.classList.remove('on')},2200)}
function tot(L){return L.reduce(function(s,x){return s+x.v*x.q},0)}
function bar(){var C=ld(KC),n=C.reduce(function(s,x){return s+x.q},0);BAR.classList.toggle('on',n>0);document.getElementById('nx-bar-n').textContent=n+(n>1?' itens':' item')+' na comanda';document.getElementById('nx-bar-t').textContent=brl(tot(C))}
function close(){SH.classList.remove('on');cur=null}
function open(mode,L){cur={mode:mode,L:L};var t=tot(L),lbl=mode==='plan'?'Assinatura':mode==='reserve'?'Reserva':'Sua comanda',h='<h3>'+lbl+'</h3>';L.forEach(function(x,i){h+='<div class="nx-ln"><b>'+e(x.i)+'</b>'+(mode==='order'?'<span class="nx-q"><button data-ck="-" data-ix="'+i+'" aria-label="Diminuir">−</button>'+x.q+'<button data-ck="+" data-ix="'+i+'" aria-label="Aumentar">+</button></span>':'')+'<span>'+brl(x.v*x.q)+'</span></div>'});h+='<div class="nx-tt"><span>Total</span><span>'+brl(t)+'</span></div>';if(PK&&t>0)h+='<button class="nx-bt" data-ck="pix">Pagar com Pix</button>';if(W)h+='<button class="nx-bt'+(PK&&t>0?' alt':'')+'" data-ck="wa">Enviar pelo WhatsApp</button>';if(!W&&!(PK&&t>0))h+='<button class="nx-bt" data-ck="save">Confirmar pedido</button><p class="nx-nt">O pagamento é combinado diretamente com '+e(BR)+'.</p>';h+='<button class="nx-bt alt" data-ck="x">Voltar</button>';PN.innerHTML=h;SH.classList.add('on')}
function rec(st){var O=ld(KO);var o={id:'P'+Date.now().toString(36).toUpperCase(),tipo:cur.mode,itens:cur.L,total:tot(cur.L),status:st,t:Date.now()};O.push(o);sv(KO,O.slice(-30));if(cur.mode==='order'){sv(KC,[]);bar()}return o}
function msg(o){var p=o.tipo==='plan'?'Quero assinar':o.tipo==='reserve'?'Quero reservar':'Meu pedido';return p+' ('+o.id+'):\\n'+o.itens.map(function(x){return x.q+'x '+x.i+' — '+brl(x.v*x.q)}).join('\\n')+'\\nTotal: '+brl(o.total)}
function pix(){var t=tot(cur.L),o=rec('aguardando pagamento'),c='';try{c=NXPIX(PK,BR,'BRASIL',t)}catch(_){}var q='';try{q=NXQR(c)}catch(_){}PN.innerHTML='<h3>Pague com Pix</h3><div class="nx-tt"><span>Total</span><span>'+brl(t)+'</span></div>'+(q?'<div class="nx-qr">'+q+'</div>':'')+'<textarea class="nx-cd" rows="4" readonly>'+e(c)+'</textarea><button class="nx-bt" data-ck="copy">Copiar código Pix</button>'+(W?'<button class="nx-bt alt" data-ck="sent">Já paguei — enviar comprovante</button>':'')+'<p class="nx-nt">Pedido '+o.id+' aguardando confirmação de '+e(BR)+'.</p><button class="nx-bt alt" data-ck="x">Fechar</button>';cur.o=o}
document.addEventListener('click',function(ev){var b=ev.target.closest&&ev.target.closest('[data-act]');if(b&&!b.closest('#nx-pn')){var a=b.dataset.act;if(a!=='order'&&a!=='plan'&&a!=='reserve')return;var it={i:b.dataset.item||'',v:num(b.dataset.price),q:1};if(a==='order'){var C=ld(KC),f=C.filter(function(x){return x.i===it.i})[0];f?f.q++:C.push(it);sv(KC,C);bar();toast(it.i+' adicionado à comanda')}else open(a,[it]);return}
if(ev.target===SH)return close();var k=ev.target.closest&&ev.target.closest('[data-ck]');if(!k||!cur)return;var c=k.dataset.ck;
if(c==='x')return close();if(c==='+'||c==='-'){var C2=ld(KC),x=C2[+k.dataset.ix];if(x){x.q+=c==='+'?1:-1;if(x.q<1)C2.splice(+k.dataset.ix,1)}sv(KC,C2);bar();return C2.length?open('order',C2):close()}
if(c==='pix')return pix();if(c==='copy'){var ta=PN.querySelector('.nx-cd');try{navigator.clipboard.writeText(ta.value)}catch(_){ta.select();document.execCommand('copy')}return toast('Código Pix copiado')}
if(c==='sent'){window.open('https://wa.me/'+W+'?text='+encodeURIComponent(msg(cur.o)+'\\nPagamento via Pix enviado.'),'_blank');return close()}
if(c==='wa'){var o=rec('enviado');window.open('https://wa.me/'+W+'?text='+encodeURIComponent(msg(o)),'_blank');toast('Pedido '+o.id+' enviado');return close()}
if(c==='save'){var o2=rec('pendente');toast('Pedido '+o2.id+' registrado');return close()}});
BAR.onclick=function(){var C=ld(KC);if(C.length)open('order',C)};bar()})();`;
  return `${css}${html}<script>${qrJs}\n${pixJs}</script><script>${run}</script>`;
}
