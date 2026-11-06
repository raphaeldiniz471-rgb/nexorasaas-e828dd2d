/** Local-first personal records. Account/project scoped cache; serial durable retry queue. */
export function userStateRuntime(): string {
  return `<script>(function(){var M=document.querySelector('meta[name="nx-app"]');if(!M)return;
var P=M.content,A=M.getAttribute('data-api'),get=Storage.prototype.getItem,set=Storage.prototype.setItem,remove=Storage.prototype.removeItem,who='',token='',busy=false;
function read(k){try{return JSON.parse(get.call(localStorage,k)||'null')}catch(_){return null}}
function identity(){var u=read('nx-user');try{var c=JSON.parse(atob(u.s.split('.')[0].replace(/-/g,'+').replace(/_/g,'/')));return c.p===P&&c.k==='s'?{id:c.u,s:u.s}:null}catch(_){return null}}
function key(k){return /^nx-ex-[a-z0-9-]+$/.test(k)||/^entry:[a-z0-9:_-]{1,80}$/.test(k)||k==='nx-wk'||k==='nx-perfil'?k:k.indexOf('nx-mod-')===0?'mod':null}
function cache(k){return 'nx-state:'+P+':'+(who||'guest')+':'+k}
function queue(){return read(cache('queue'))||{}}
function ready(){window.dispatchEvent(new Event('nx-state-ready'))}
function notice(s){var t=document.getElementById('nx-toast');if(t){t.textContent=s;t.classList.add('on');setTimeout(function(){t.classList.remove('on')},2400)}}
function api(b){return fetch(A+'/api/public/app-user-state',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(Object.assign({p:P},b))}).then(function(r){if(!r.ok)throw new Error(String(r.status));return r.json()})}
function flush(){if(!who||busy||!navigator.onLine)return;var q=queue(),k=Object.keys(q)[0];if(!k)return;busy=true;var item=q[k],id=who;api(Object.assign({a:'write',key:k},item)).then(function(){if(id!==who)return;var next=queue();if(next[k]&&next[k].mutation===item.mutation)delete next[k];set.call(localStorage,cache('queue'),JSON.stringify(next));notice('Salvo na sua conta ✓')}).catch(function(){notice('Salvo neste aparelho; sincronização pendente.')}).finally(function(){busy=false;if(id===who&&navigator.onLine)setTimeout(flush,3000)})}
function load(){var x=identity();who=x?x.id:'';token=x?x.s:'';if(!who){ready();return}var id=who;api({a:'read'}).then(function(j){if(id!==who)return;var q=queue();(j.entries||[]).forEach(function(e){if(!q[e.key])set.call(localStorage,cache(e.key),JSON.stringify(e.value))});ready();flush()}).catch(function(){ready();flush()})}
Storage.prototype.getItem=function(k){var v=this===localStorage?key(String(k)):null;return get.call(this,v?cache(v):k)};
Storage.prototype.setItem=function(k,v){var mapped=this===localStorage?key(String(k)):null;if(!mapped){set.call(this,k,v);if(k==='nx-user'){var x=identity();if((x?x.id:'')!==who)location.reload();else if(x){token=x.s;flush()}}return}set.call(this,cache(mapped),v);if(!who)return;try{var value=JSON.parse(v);if(new TextEncoder().encode(v).length>131072){notice('Registro grande demais para sincronizar.');return}var q=queue();q[mapped]={value:value,mutation:crypto.randomUUID()};set.call(this,cache('queue'),JSON.stringify(q));flush()}catch(_){}};
Storage.prototype.removeItem=function(k){var mapped=this===localStorage?key(String(k)):null;remove.call(this,mapped?cache(mapped):k);if(k==='nx-user'&&who)location.reload()};
window.addEventListener('online',flush);window.addEventListener('focus',function(){if(Object.keys(queue()).length)flush();else load()});load();
document.addEventListener('submit',function(e){var f=e.target;if(!f.matches||!f.matches('[data-act="log-data"],[data-act="save-entry"]'))return;e.preventDefault();var id=f.dataset.key||f.id;if(!id||!/^[a-z0-9:_-]{1,80}$/.test(id))return;localStorage.setItem('entry:'+id,JSON.stringify(Object.fromEntries(new FormData(f))))});
document.addEventListener('change',function(e){var b=e.target;if(b.dataset.act!=='check-item')return;var id=b.dataset.key||b.id;if(id&&/^[a-z0-9:_-]{1,80}$/.test(id))localStorage.setItem('entry:'+id,JSON.stringify({checked:b.checked}))});
window.addEventListener('nx-state-ready',function(){document.querySelectorAll('[data-key]').forEach(function(el){var value;try{value=JSON.parse(localStorage.getItem('entry:'+el.dataset.key)||'null')}catch(_){}if(!value)return;if(el.matches('form'))Object.keys(value).forEach(function(k){var field=el.elements.namedItem(k);if(field)field.value=value[k]});else if(el.dataset.act==='check-item')el.checked=!!value.checked})});
})()</script>`;
}