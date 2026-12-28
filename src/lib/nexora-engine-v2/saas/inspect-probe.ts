/** Browser-only inspection copy, with no account, record API or compiler dependency. */
export const INSPECT_WIDTHS = [1280, 351] as const;
export const INSPECT_ROUNDS = 2;

/** Runs inside the isolated copy only; it is never saved. Storage is in memory because the frame has no origin. */
const PROBE = String.raw`(function(){var N="__NX_NONCE__",errs=[],push=function(m){if(errs.length<8)errs.push(String(m).slice(0,160))};
function mem(){var m={},s={getItem:function(k){return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}},key:function(i){return Object.keys(m)[i]||null}};return s}
["localStorage","sessionStorage"].forEach(function(n){try{window[n].getItem("x")}catch(_){try{Object.defineProperty(window,n,{value:mem(),configurable:true})}catch(_){}}});
addEventListener("error",function(e){push(e.message||"error")});
addEventListener("unhandledrejection",function(e){push("promise: "+((e.reason&&e.reason.message)||e.reason))});
function seen(el){var r=el.getBoundingClientRect();return r.width>0&&r.height>0}
function run(){var out=[],scs=[].slice.call(document.querySelectorAll(".nx-screen")).slice(0,40),i=0,W=innerWidth;
 function done(){parent.postMessage({nx:N,width:W,errors:errs,screens:out},"*")}
 function next(){if(i>=scs.length){done();return}var sc=scs[i++];try{location.hash=sc.id}catch(_){}
  setTimeout(function(){var r={id:sc.id.slice(0,80),owner:sc.dataset.nxAud==="owner",shown:false,empty:false,overflow:0,dead:0,list:true,form:true,free:false,shell:false};
   try{r.shown=getComputedStyle(sc).display!=="none";r.free=!!sc.querySelector("[data-nx-universal]");r.shell=!!sc.querySelector(".nu-shell");
    if(r.shown){r.empty=!(sc.innerText||"").trim();r.overflow=Math.max(0,Math.round(document.documentElement.scrollWidth-W));
     r.dead=[].filter.call(sc.querySelectorAll('a[href^="#s-"]'),function(a){return !document.getElementById(a.getAttribute("href").slice(1))}).length;
     var l=sc.querySelector("[data-nx-list]");if(l)r.list=seen(l);
     var b=[].filter.call(sc.querySelectorAll("[data-nx-new]"),seen)[0];
     if(b){b.click();var d=document.querySelector("dialog[open]");r.form=!!d||[].some.call(sc.querySelectorAll("form"),seen);if(d&&d.close)d.close()}}
   }catch(e){push("probe: "+(e&&e.message))}
   out.push(r);next()},60)}
 next()}
if(document.readyState==="complete")setTimeout(run,350);else addEventListener("load",function(){setTimeout(run,350)});
})();`;

/** Inspection copy: the probe goes first so it sees every later error. A doc that already carries the app marker is refused. */
export function withProbe(html: string, nonce: string): string | null {
  if (!/^[a-z0-9]{16,40}$/.test(nonce) || /<meta name="nx-app"/.test(html)) return null;
  const at = html.search(/<head[^>]*>/i);
  if (at < 0) return null;
  const end = html.indexOf(">", at) + 1;
  return html.slice(0, end) + `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; form-action 'none';"><script>${PROBE.replace("__NX_NONCE__", nonce)}</script>` + html.slice(end);
}

