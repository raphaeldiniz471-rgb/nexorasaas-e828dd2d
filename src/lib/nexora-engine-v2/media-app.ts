/**
 * Fase 1.2 — App de mídia (áudio/vídeo estilo Spotify/Netflix/YouTube).
 * Puro: itens e links de mídia vêm SÓ do prompt; sem link real o item aparece
 * como "em breve" e não toca nada falso. Estado (fila, favoritos, playlists,
 * progresso, reproduções) persiste no navegador.
 */
import type { AppInput, AppItem } from "./apps";

export type MediaType = "audio" | "video" | "youtube" | "vimeo" | "hls" | null;
export type MediaItem = { name: string; by: string | null; genre: string; src: string | null; type: MediaType; image: string | null; description: string | null; duration: string | null };

const URL_RE = /https?:\/\/[^\s<>"')]+/gi;

export function mediaType(url: string | null | undefined): MediaType {
  if (!url) return null;
  const u = url.toLowerCase();
  if (/youtube\.com\/watch\?v=|youtu\.be\//.test(u)) return "youtube";
  if (/vimeo\.com\/\d+/.test(u)) return "vimeo";
  if (/\.m3u8(\?|$)/.test(u)) return "hls";
  if (/\.(mp3|m4a|aac|ogg|oga|wav|flac|opus)(\?|$)/.test(u)) return "audio";
  if (/\.(mp4|webm|mov|m4v)(\?|$)/.test(u)) return "video";
  return null;
}

/** Converte links do YouTube/Vimeo em endereço de player incorporado. */
export function embedUrl(url: string, type: MediaType): string | null {
  if (type === "youtube") { const id = url.match(/(?:v=|youtu\.be\/)([\w-]{6,})/)?.[1]; return id ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` : null; }
  if (type === "vimeo") { const id = url.match(/vimeo\.com\/(\d+)/)?.[1]; return id ? `https://player.vimeo.com/video/${id}?autoplay=1` : null; }
  return null;
}

export function isVideoApp(prompt: string): boolean {
  return /\b(netflix|youtube|filmes?|s[eé]ries?|epis[oó]dios?|v[ií]deos?|videoaulas?|canal|temporadas?)\b/i.test(prompt);
}

const GENRE_RE = /\b(?:g[eê]nero|categoria|estilo)\s*[:=]\s*([^\n,;|]+?)(?=\s+[-–—]\s|\s*$|[,;|])/i;
const DUR_RE = /\b(\d{1,2}:\d{2}(?::\d{2})?)\b/;

/** Extrai faixas/episódios: cada linha de lista vira um item; link, gênero, autor e duração saem da mesma linha. */
export function extractMediaItems(prompt: string, base: AppItem[] = []): MediaItem[] {
  const lines = prompt.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const listed = lines.filter((l) => /^(?:[-*•▪]|\d{1,3}[.)])\s+/.test(l));
  const out: MediaItem[] = []; const seen = new Set<string>();
  const push = (raw: string) => {
    const urls = raw.match(URL_RE) ?? [];
    const src = urls.find((u) => mediaType(u)) ?? null;
    const image = urls.find((u) => /\.(jpe?g|png|webp|avif)(\?|$)/i.test(u)) ?? null;
    let txt = raw.replace(/^(?:[-*•▪]|\d{1,3}[.)])\s+/, "").replace(URL_RE, " ");
    const duration = txt.match(DUR_RE)?.[1] ?? null; txt = txt.replace(DUR_RE, " ").replace(/\s+/g, " ").trim();
    const genre = txt.match(GENRE_RE)?.[1]?.trim() ?? null; txt = txt.replace(GENRE_RE, " ");
    const parts = txt.split(/\s+[-–—|]\s+|\s*\|\s*/).map((s) => s.replace(/[()[\]]/g, " ").replace(/\s+/g, " ").replace(/^[\s\-–—|:]+|[\s\-–—|:]+$/g, "").trim()).filter((s) => s.length > 1);
    const name = parts[0]; if (!name || name.length > 80) return;
    const k = name.toLowerCase(); if (seen.has(k)) return; seen.add(k);
    const byPart = parts[1] && parts[1].length <= 50 ? parts[1].replace(/^(?:por|de|by|artista\s*:?)\s+/i, "") : null;
    out.push({ name, by: byPart, genre: genre ?? "Destaques", src, type: mediaType(src), image, description: parts.slice(2).join(" · ") || null, duration });
  };
  (listed.length ? listed : []).forEach(push);
  if (!out.length) for (const b of base) push(`- ${b.name}${b.description ? " - " + b.description : ""}`);
  return out;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const CSS = `.nxl{display:grid;gap:.6rem}.nxc{display:flex;flex-wrap:wrap;gap:.35rem .75rem;padding:.85rem 1rem;border-radius:14px;background:rgba(255,255,255,.05)}.nxc:has(>.nxh){display:none}.nxd:first-child{flex:1 1 100%;font-weight:700}*{box-sizing:border-box}body{margin:0;font-family:Manrope,system-ui,sans-serif;background:#0b0c10;color:#f3f4f6;padding-bottom:150px}a{color:inherit}button{font:inherit;cursor:pointer;border:0;border-radius:99px;min-height:40px;padding:0 1rem;background:var(--a);color:var(--i);font-weight:700}button.g{background:rgba(255,255,255,.08);color:#f3f4f6}button:disabled{opacity:.45;cursor:not-allowed}.top{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:.75rem;padding:.75rem 1rem;background:rgba(11,12,16,.92);backdrop-filter:blur(12px)}.top b{font-size:1.2rem;margin-right:auto}.top b em{font-style:normal;color:var(--a)}main{padding:1rem;max-width:1200px;margin:0 auto}.hero{border-radius:18px;padding:1.5rem;background:linear-gradient(135deg,var(--a),#111 75%);color:#fff;margin-bottom:1.25rem}.hero h1{margin:.2rem 0;font-size:clamp(1.6rem,6vw,2.6rem)}.row{margin:1.25rem 0}.row h2{font-size:1.05rem;margin:0 0 .6rem}.rail{display:flex;gap:.75rem;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:.4rem}.it{flex:none;width:150px;scroll-snap-align:start;display:grid;gap:.35rem;background:none;color:inherit;padding:0;border-radius:12px;text-align:left;min-height:0;font-weight:400}.vid .it{width:220px}.cv{aspect-ratio:1;border-radius:12px;background:linear-gradient(135deg,var(--a),#1f2937);display:grid;place-items:center;font-size:2.4rem;font-weight:800;overflow:hidden;position:relative}.vid .cv{aspect-ratio:16/9}.cv img{width:100%;height:100%;object-fit:cover;position:absolute;inset:0}.it small,.m{color:#9ca3af;font-size:.8rem}.soon{position:absolute;bottom:6px;left:6px;background:rgba(0,0,0,.7);font-size:.7rem;padding:.15rem .5rem;border-radius:99px}.srch{width:100%;min-height:46px;border-radius:12px;border:1px solid #262a33;background:#14161c;color:#fff;padding:0 1rem;font:inherit}.list{display:grid;gap:.4rem}.li{display:grid;grid-template-columns:44px 1fr auto auto;gap:.6rem;align-items:center;padding:.4rem;border-radius:10px;background:#12141a}.li .cv{width:44px;font-size:1rem}.fav{background:none;color:#9ca3af;padding:0 .5rem;min-height:36px;font-size:1.2rem}.fav.on{color:#ef4444}.bar{position:fixed;left:0;right:0;bottom:56px;z-index:30;background:#16181f;border-top:1px solid #23262f;padding:.5rem .75rem;display:grid;gap:.35rem}.bar .h{display:flex;align-items:center;gap:.5rem}.bar .h div{flex:1;min-width:0}.bar .h strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bar input[type=range]{width:100%;accent-color:var(--a)}.bar .c{display:flex;gap:.4rem;align-items:center;justify-content:center}.bar .c button{min-width:44px;padding:0 .6rem}.tabs{position:fixed;left:0;right:0;bottom:0;height:56px;z-index:31;display:grid;grid-template-columns:repeat(4,1fr);background:#0b0c10;border-top:1px solid #1f222a}.tabs button{background:none;color:#9ca3af;border-radius:0;font-size:.78rem}.tabs button[aria-current=true]{color:var(--a)}.stage{position:fixed;inset:0;z-index:50;background:#000;display:flex;flex-direction:column}.stage video,.stage iframe{flex:1;width:100%;border:0;background:#000}.stage .h{display:flex;gap:.5rem;padding:.5rem;align-items:center;flex-wrap:wrap}.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:.6rem}.kpis div{background:#12141a;border-radius:12px;padding:.8rem}.kpis b{display:block;font-size:1.4rem}table{width:100%;border-collapse:collapse;font-size:.88rem}td,th{padding:.45rem;border-bottom:1px solid #23262f;text-align:left}.empty{color:#9ca3af;padding:1rem 0}@media(min-width:900px){.bar{bottom:0;left:0;right:0;grid-template-columns:1fr 2fr 1fr;align-items:center}.tabs{position:sticky;top:60px;height:auto;display:flex;gap:.25rem;background:transparent;border:0;padding:0 1rem;max-width:1200px;margin:0 auto}.tabs button{width:auto;font-size:.9rem}body{padding-bottom:110px}}`;

const RUNTIME = `(function(){var D=JSON.parse(document.getElementById("nx-data").textContent),K="nx_media_"+D.brand,S=Object.assign({view:"inicio",q:"",favs:[],lists:{},plays:{},pos:{},queue:[],now:-1,speed:1,vol:1},JSON.parse(localStorage.getItem(K)||"{}"));S.view="inicio";S.stage=false;
function pl(m){try{var x=m.play();if(x&&x.catch)x.catch(function(){})}catch(_){}}var A=new Audio();A.preload="metadata";var hlsP=null,lastSave=0;
function save(){localStorage.setItem(K,JSON.stringify({favs:S.favs,lists:S.lists,plays:S.plays,pos:S.pos,queue:S.queue,now:S.now,speed:S.speed,vol:S.vol}))}
function e(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function t(s){if(!isFinite(s))return"0:00";s=Math.floor(s);return Math.floor(s/60)+":"+("0"+s%60).slice(-2)}
function cv(x,i){return'<div class="cv">'+(x.image?'<img src="'+e(x.image)+'" alt="" loading="lazy">':e(x.name.charAt(0).toUpperCase()))+(x.src?"":'<span class="soon">Em breve</span>')+"</div>"}
function tile(i){var x=D.items[i];return'<button class="it" data-open="'+i+'" aria-label="'+e(x.name)+'">'+cv(x,i)+"<strong>"+e(x.name)+"</strong><small>"+e(x.by||x.genre)+(x.duration?" · "+e(x.duration):"")+"</small></button>"}
function line(i){var x=D.items[i],f=S.favs.indexOf(i)>-1;return'<div class="li">'+cv(x,i)+"<div><strong>"+e(x.name)+'</strong><div class="m">'+e(x.by||x.genre)+'</div></div><button class="fav'+(f?" on":"")+'" data-fav="'+i+'" aria-label="Favoritar">'+(f?"♥":"♡")+'</button><button data-play="'+i+'"'+(x.src?"":" disabled")+">▶</button></div>"}
function genres(){var g={};D.items.forEach(function(x,i){(g[x.genre]=g[x.genre]||[]).push(i)});return g}
function idx(){return D.items.map(function(_,i){return i})}
var V={inicio:function(){var g=genres(),cont=Object.keys(S.pos).map(Number).filter(function(i){return D.items[i]&&S.pos[i]>5});var h='<section class="hero"><small>'+e(D.video?"Assista agora":"Ouça agora")+"</small><h1>"+e(D.brand)+"</h1><p>"+e(D.lead)+"</p>"+(D.items.some(function(x){return x.src})?'<button data-play="'+D.items.findIndex(function(x){return x.src})+'">▶ Reproduzir</button>':"")+"</section>";if(cont.length)h+='<div class="row"><h2>Continuar '+(D.video?"assistindo":"ouvindo")+'</h2><div class="rail">'+cont.map(tile).join("")+"</div></div>";Object.keys(g).forEach(function(k){h+='<div class="row"><h2>'+e(k)+'</h2><div class="rail">'+g[k].map(tile).join("")+"</div></div>"});return h},
busca:function(){var q=S.q.toLowerCase(),r=idx().filter(function(i){var x=D.items[i];return!q||(x.name+" "+(x.by||"")+" "+x.genre).toLowerCase().indexOf(q)>-1});return'<input class="srch" data-q="1" placeholder="Buscar '+(D.video?"títulos":"músicas, artistas")+'" value="'+e(S.q)+'"><div class="list" style="margin-top:.75rem">'+(r.length?r.map(line).join(""):'<p class="empty">Nada encontrado.</p>')+"</div>"},
biblioteca:function(){var h="<h2>Favoritos</h2>"+(S.favs.length?'<div class="list">'+S.favs.filter(function(i){return D.items[i]}).map(line).join("")+"</div>":'<p class="empty">Toque em ♡ para salvar.</p>');h+='<h2>Playlists</h2><form id="pl" style="display:flex;gap:.5rem"><input class="srch" name="n" placeholder="Nome da nova playlist" required maxlength="40"><button>Criar</button></form>';Object.keys(S.lists).forEach(function(n){var l=S.lists[n];h+='<div class="row"><h2>'+e(n)+' <small class="m">'+l.length+' itens</small> <button class="g" data-plplay="'+e(n)+'"'+(l.length?"":" disabled")+'>▶</button> <button class="g" data-pldel="'+e(n)+'">Excluir</button></h2><div class="list">'+(l.length?l.map(line).join(""):'<p class="empty">Abra um item e adicione aqui.</p>')+"</div></div>"});return h},
painel:function(){var tot=0,rows=idx().map(function(i){var p=S.plays[i]||0;tot+=p;return[p,i]}).sort(function(a,b){return b[0]-a[0]});var n=D.items.filter(function(x){return x.src}).length;return"<h2>Painel do criador</h2><p class=\\"m\\">Números reais deste aparelho.</p><div class=\\"kpis\\"><div><small>Reproduções</small><b>"+tot+"</b></div><div><small>Itens publicados</small><b>"+n+"/"+D.items.length+"</b></div><div><small>Favoritos</small><b>"+S.favs.length+"</b></div><div><small>Playlists</small><b>"+Object.keys(S.lists).length+'</b></div></div><div class="nxl" style="margin-top:1rem"><div class="nxc"><span class="nxh">Item</span><span class="nxh">Reproduções</span><span class="nxh">Status</span></div>'+rows.map(function(r){var x=D.items[r[1]];return"<div class="nxc"><span class="nxd">"+e(x.name)+"</span><span class="nxd">"+r[0]+"</span><span class="nxd">"+(x.src?"Publicado":"Sem arquivo")+"</span></div>"}).join("")+"</div>"}};
function ficha(i){var x=D.items[i],ls=Object.keys(S.lists);return'<div class="stage" style="background:#0b0c10;overflow:auto"><div class="h"><button class="g" data-close="1">← Voltar</button></div><main>'+cv(x,i).replace('class="cv"','class="cv" style="max-width:320px;margin:0 auto"')+"<h1>"+e(x.name)+'</h1><p class="m">'+e([x.by,x.genre,x.duration].filter(Boolean).join(" · "))+"</p>"+(x.description?"<p>"+e(x.description)+"</p>":"")+'<div style="display:flex;gap:.5rem;flex-wrap:wrap"><button data-play="'+i+'"'+(x.src?"":" disabled")+">"+(x.src?"▶ Reproduzir":"Em breve")+'</button><button class="g" data-fav="'+i+'">'+(S.favs.indexOf(i)>-1?"♥ Favorito":"♡ Favoritar")+'</button><button class="g" data-enq="'+i+'"'+(x.src?"":" disabled")+">+ Fila</button></div>"+(ls.length?'<p class="m">Adicionar à playlist:</p><div style="display:flex;gap:.4rem;flex-wrap:wrap">'+ls.map(function(n){return'<button class="g" data-pladd="'+e(n)+'" data-i="'+i+'">'+e(n)+"</button>"}).join("")+"</div>":"")+"</main></div>"}
function stage(){var x=D.items[S.now];if(!x)return"";var w=x.type==="youtube"||x.type==="vimeo";return'<div class="stage"><div class="h"><button class="g" data-close="1">← Voltar</button><strong style="flex:1">'+e(x.name)+"</strong>"+(w?"":'<select data-speed="1" aria-label="Velocidade">'+[1,1.25,1.5,2].map(function(s){return"<option"+(s==S.speed?" selected":"")+' value="'+s+'">'+s+"x</option>"}).join("")+"</select>")+'<button class="g" data-next="1">Próximo ›</button></div>'+(w?'<iframe src="'+e(x.embed)+'" allow="autoplay;fullscreen;picture-in-picture" allowfullscreen></iframe>':'<video id="vv" controls playsinline></video>')+"</div>"}
function bar(){var x=D.items[S.now];if(!x||S.stage||x.kind==="v")return"";return'<div class="bar"><div class="h"><div><strong>'+e(x.name)+'</strong><span class="m">'+e(x.by||x.genre)+'</span></div><button class="fav'+(S.favs.indexOf(S.now)>-1?" on":"")+'" data-fav="'+S.now+'">'+(S.favs.indexOf(S.now)>-1?"♥":"♡")+'</button></div><div><input type="range" id="sk" min="0" max="1000" value="0" aria-label="Posição"><div class="m" style="display:flex;justify-content:space-between"><span id="tc">0:00</span><span id="td">'+e(x.duration||"")+'</span></div></div><div class="c"><button class="g" data-prev="1" aria-label="Anterior">⏮</button><button id="pp" data-toggle="1" aria-label="Tocar ou pausar">'+(A.paused?"▶":"⏸")+'</button><button class="g" data-next="1" aria-label="Próxima">⏭</button><input type="range" data-vol="1" min="0" max="1" step="0.05" value="'+S.vol+'" style="max-width:110px" aria-label="Volume"></div></div>'}
function r(){var o=S.open!=null?ficha(S.open):"";document.getElementById("app").innerHTML='<header class="top"><b>'+e(D.brand)+'</b></header><nav class="tabs">'+[["inicio","Início"],["busca","Buscar"],["biblioteca","Biblioteca"],["painel","Painel"]].map(function(v){return'<button data-view="'+v[0]+'"'+(S.view===v[0]?' aria-current="true"':"")+">"+v[1]+"</button>"}).join("")+"</nav><main"+(D.video?' class="vid"':"")+">"+V[S.view]()+"</main>"+bar()+o+(S.stage?stage():"");if(S.stage)mountVideo()}
function attach(el,x){if(x.type==="hls"&&!el.canPlayType("application/vnd.apple.mpegurl")){(hlsP=hlsP||new Promise(function(ok){var s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js";s.onload=ok;document.head.appendChild(s)})).then(function(){var h=new window.Hls();h.loadSource(x.src);h.attachMedia(el)})}else el.src=x.src}
function mountVideo(){var x=D.items[S.now],v=document.getElementById("vv");if(!v||v.dataset.k==S.now)return;v.dataset.k=S.now;attach(v,x);v.playbackRate=S.speed;v.addEventListener("loadedmetadata",function(){var p=S.pos[S.now]||0;if(p&&p<v.duration-15&&p/v.duration<.95)v.currentTime=p},{once:true});v.addEventListener("timeupdate",function(){if(Date.now()-lastSave>5000){lastSave=Date.now();S.pos[S.now]=v.currentTime;save()}});v.addEventListener("ended",function(){delete S.pos[S.now];save();next()});pl(v)}
function play(i){var x=D.items[i];if(!x||!x.src)return;S.now=i;S.plays[i]=(S.plays[i]||0)+1;S.open=null;if(x.kind==="v"){A.pause();S.stage=true}else{S.stage=false;attach(A,x);A.playbackRate=S.speed;A.volume=S.vol;var p=S.pos[i]||0;A.addEventListener("loadedmetadata",function(){if(p&&p<A.duration-15&&p/A.duration<.95)A.currentTime=p},{once:true});pl(A)}save();r()}
function order(){var q=S.queue.filter(function(i){return D.items[i]&&D.items[i].src});return q.length?q:idx().filter(function(i){return D.items[i].src})}
function next(){var o=order(),k=o.indexOf(S.now);if(o.length)play(o[(k+1)%o.length])}function prev(){var o=order(),k=o.indexOf(S.now);if(A.currentTime>3){A.currentTime=0;return}if(o.length)play(o[(k-1+o.length)%o.length])}
A.addEventListener("timeupdate",function(){var s=document.getElementById("sk"),c=document.getElementById("tc"),d=document.getElementById("td");if(s&&A.duration)s.value=Math.round(A.currentTime/A.duration*1000);if(c)c.textContent=t(A.currentTime);if(d&&A.duration)d.textContent=t(A.duration);if(Date.now()-lastSave>5000){lastSave=Date.now();S.pos[S.now]=A.currentTime;save()}});
A.addEventListener("ended",function(){delete S.pos[S.now];save();next()});A.addEventListener("play",function(){var b=document.getElementById("pp");if(b)b.textContent="⏸"});A.addEventListener("pause",function(){var b=document.getElementById("pp");if(b)b.textContent="▶"});
document.addEventListener("click",function(ev){var b=ev.target.closest("button");if(!b||b.disabled)return;var d=b.dataset;
if(d.view){S.view=d.view;S.open=null;scrollTo(0,0)}else if(d.open){S.open=+d.open}else if(d.play){play(+d.play);return}else if(d.toggle){if(A.paused)pl(A);else A.pause();return}else if(d.next){next();return}else if(d.prev){prev();return}
else if(d.fav){var i=+d.fav,k=S.favs.indexOf(i);if(k>-1)S.favs.splice(k,1);else S.favs.push(i)}else if(d.enq){S.queue.push(+d.enq)}else if(d.close){if(S.stage){S.stage=false;var v=document.getElementById("vv");if(v){S.pos[S.now]=v.currentTime;v.pause()}}else S.open=null}
else if(d.pladd){var l=S.lists[d.pladd];if(l&&l.indexOf(+d.i)<0)l.push(+d.i);S.open=null}else if(d.pldel){delete S.lists[d.pldel]}else if(d.plplay){S.queue=S.lists[d.plplay].slice();play(S.queue[0]);return}else return;save();r()});
document.addEventListener("submit",function(ev){if(ev.target.id!=="pl")return;ev.preventDefault();var n=String(new FormData(ev.target).get("n")||"").trim().slice(0,40);if(n&&!S.lists[n])S.lists[n]=[];save();r()});
document.addEventListener("input",function(ev){var x=ev.target;if(x.dataset.q){S.q=x.value;r();var n=document.querySelector("[data-q]");n.focus();n.setSelectionRange(n.value.length,n.value.length)}else if(x.id==="sk"&&A.duration){A.currentTime=x.value/1000*A.duration}else if(x.dataset.vol){S.vol=+x.value;A.volume=S.vol;save()}});
document.addEventListener("change",function(ev){if(ev.target.dataset.speed){S.speed=+ev.target.value;var v=document.getElementById("vv");if(v)v.playbackRate=S.speed;A.playbackRate=S.speed;save()}});
document.addEventListener("keydown",function(ev){if(ev.key==="Escape"&&(S.stage||S.open!=null)){S.stage=false;S.open=null;r()}});
if(S.now>=0&&!D.items[S.now])S.now=-1;if(S.now>=0&&D.items[S.now].kind!=="v"&&D.items[S.now].src)attach(A,D.items[S.now]);r()})();`;

export function renderMediaApp(a: AppInput, accent: { base: string; ink: string }): string {
  const prompt = a.prompt ?? "";
  const video = isVideoApp(prompt);
  const items = extractMediaItems(prompt, a.items).map((m) => ({ ...m, kind: m.type === "audio" || (m.type === "hls" && !video) ? "a" : m.type ? "v" : null, embed: m.src && m.type ? embedUrl(m.src, m.type) : null }));
  const data = JSON.stringify({ brand: a.brand, lead: a.lead ?? "", video, items }).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(a.brand)}</title><meta name="description" content="${esc(a.lead || a.brand)}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(a.brand)}"><meta property="og:description" content="${esc(a.lead || a.brand)}"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;700;800&display=swap"><style>:root{--a:${accent.base};--i:${accent.ink}}${CSS}</style></head><body data-app="media"><div id="app"></div><script type="application/json" id="nx-data">${data}</script><script>${RUNTIME}</script></body></html>`;
}
