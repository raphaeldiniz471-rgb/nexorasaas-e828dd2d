/** Links validated module sources into a scripts-only frame. The frame has no origin, direct API access or app token; HTTPS images are allowed.
 * Local mode uses memory; cloud mode delegates bounded record requests to the parent host and verified app API. */
export type Transpile = (source: string, path: string) => string;
import { BUDGET_NAME, createSoftwareBudget, instrumentSoftware } from "./software-budget";
import { frameClient } from "./software-bridge";
type Manifest = { modules?: { id?: unknown; label?: unknown; view?: unknown }[]; screens?: { module?: unknown; audience?: unknown }[] };

const EXTERNAL = ["react", "react/jsx-runtime"];
const CODE = /\.(tsx?|js)$/;
const inline = (js: string) => js.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
const q = (v: unknown) => inline(JSON.stringify(v));

function resolve(from: string, spec: string, files: Record<string, string>): string | null {
  const parts = from.split("/").slice(0, -1);
  for (const seg of spec.split("/")) { if (seg === "..") { if (!parts.length) return null; parts.pop(); } else if (seg !== "." && seg) parts.push(seg); }
  const base = parts.join("/");
  return [base, base + ".ts", base + ".tsx", base + ".js", base + ".json"].find(p => Object.prototype.hasOwnProperty.call(files, p)) ?? null;
}

/** One classic script: a closed module table. A module reaches only its own package files and the React runtime. */
export function linkSoftware(files: Record<string, string>, transpile: Transpile): { code: string } | { errors: string[] } {
  const errors: string[] = [], table: string[] = [];
  if (Object.keys(files).length > 250 || JSON.stringify(files).length > 1_000_000) return { errors: ["Pacote muito grande para executar."] };
  for (const [path, source] of Object.entries(files)) {
    if (path.endsWith(".json")) { try { table.push(`${q(path)}:[function(require,module){module.exports=${q(JSON.parse(source))}},{}]`); } catch { errors.push(`${path}: JSON inválido`); } continue; }
    if (!CODE.test(path)) continue;
    let js: string;
    try { js = instrumentSoftware(transpile(source, path)); } catch (e) { errors.push(`${path}: ${(e instanceof Error ? e.message : "erro de compilação").slice(0, 200)}`); continue; }
    const map: Record<string, string> = {};
    for (const m of js.matchAll(/\brequire\(\s*(["'])([^"']+)\1\s*\)/g)) {
      const spec = m[2]!;
      if (EXTERNAL.includes(spec)) continue;
      const target = spec.startsWith(".") ? resolve(path, spec, files) : null;
      if (target) map[spec] = target; else errors.push(`${path}: importação não permitida "${spec.slice(0, 80)}"`);
    }
    table.push(`${q(path)}:[function(require,module,exports){${js}\n},${q(map)}]`);
  }
  if (errors.length) return { errors };
  return { code: `(function(){const ${BUDGET_NAME}=(${createSoftwareBudget.toString()})();var D={${table.join(",\n")}},X=globalThis.__nxReact||{},E=${q(EXTERNAL)},C={};function load(id){if(C[id])return C[id].exports;var d=D[id];if(!d)throw new Error("Módulo ausente: "+id);var m=C[id]={exports:{}};try{d[0](function(s){var t=d[1][s];if(t)return load(t);if(E.indexOf(s)>=0&&X[s])return X[s];throw new Error("Importação não permitida: "+s)},m,m.exports)}catch(e){delete C[id];throw e}return m.exports}globalThis.__nxLoad=load})();` };
}

/** Records of this run only. The package's own rules/check.js decides refusals, exactly as the UI preflight would. */
export function memoryClient(check: (entity: string, op: "put" | "del", next: Record<string, unknown> | null, prev: Record<string, unknown> | null) => string[]) {
  const store: Record<string, Record<string, unknown>[]> = {};
  const rows = (e: string) => store[e] ?? (store[e] = []);
  const refuse = (messages: string[]) => { if (messages.length) throw new Error(messages[0]); };
  return {
    async list(entity: string) { return { rows: rows(entity).slice(), complete: false as const }; },
    async put(entity: string, row: Record<string, unknown>) {
      const all = rows(entity), at = all.findIndex(r => r["id"] === row["id"]), prev = at >= 0 ? all[at]! : null;
      refuse(check(entity, "put", row, prev));
      if (at >= 0) all[at] = { ...prev, ...row }; else all.unshift({ ...row });
      return {};
    },
    async remove(entity: string, id: string) {
      const all = rows(entity), at = all.findIndex(r => r["id"] === id);
      if (at < 0) return {};
      refuse(check(entity, "del", null, all[at]!));
      all.splice(at, 1);
      return {};
    },
  };
}

const HOST = String.raw`(function(){var cfg=__CFG__,errs=[],failed=[],sent=false;
function say(ok,mounted){parent.postMessage({nx:cfg.nonce,ok:ok&&!errs.length&&!failed.length,errors:errs.slice(0,8),failedModules:failed.slice(0,8),mounted:mounted||[]},"*")}
function fail(m){if(errs.length<8)errs.push(String(m).slice(0,200));say(false)}
addEventListener("error",function(e){fail(e.message||"erro")});
addEventListener("unhandledrejection",function(e){fail((e.reason&&e.reason.message)||e.reason)});
if(!crypto.randomUUID)crypto.randomUUID=function(){var b=crypto.getRandomValues(new Uint8Array(16)),h=[].map.call(b,function(x){return(x+256).toString(16).slice(1)}).join("");return h.slice(0,8)+"-"+h.slice(8,12)+"-4"+h.slice(13,16)+"-a"+h.slice(17,20)+"-"+h.slice(20)};
try{var X=globalThis.__nxReact,R=X.react,h=R.createElement,load=globalThis.__nxLoad;
var rules=load("rules/check.js"),client=cfg.cloud?(__BRIDGE__)(cfg.nonce):(__CLIENT__)(rules.check);
function loadViews(){return cfg.modules.filter(function(m){return m.audience!=="owner"||cfg.role==="owner"}).map(function(m){try{return{id:m.id,label:m.label,audience:m.audience,View:load(m.view).View}}catch(e){if(failed.indexOf(m.id)<0)failed.push(m.id);fail(m.id+": "+(e&&e.message));function LoadFailure(){return h("div",{role:"alert",className:"nx-module-error"},h("p",null,"Este módulo falhou ao abrir."),h("button",{type:"button",onClick:function(){try{var View=load(m.view).View;views=views.map(function(v){return v.id===m.id?{id:v.id,label:v.label,audience:v.audience,View:View}:v});var idx=failed.indexOf(m.id);if(idx>=0)failed.splice(idx,1);errs=errs.filter(function(message){return message.indexOf(m.id+": ")!==0});root.render(h(App));say(true,views.map(function(v){return v.id}))}catch(error){fail(m.id+": "+(error&&error.message))}}},"Tentar recarregar módulo"))}return{id:m.id,label:m.label,audience:m.audience,View:LoadFailure}})}}
var views=loadViews();
function Guard(p){R.Component.call(this,p);this.state={e:null}}
Guard.prototype=Object.create(R.Component.prototype);Guard.prototype.constructor=Guard;
Guard.getDerivedStateFromError=function(e){return{e:e}};
Guard.prototype.componentDidCatch=function(e){var id=this.props.id;if(failed.indexOf(id)<0)failed.push(id);fail(id+": "+(e&&e.message))};
Guard.prototype.render=function(){var self=this;if(!this.state.e)return this.props.children;return h("div",{role:"alert",className:"nx-module-error"},h("p",null,"Este módulo falhou ao abrir."),h("button",{type:"button",onClick:function(){var id=self.props.id,idx=failed.indexOf(id);if(idx>=0)failed.splice(idx,1);errs=errs.filter(function(message){return message.indexOf(id+": ")!==0});self.setState({e:null});say(true,views.map(function(v){return v.id}))}},"Tentar recarregar módulo"))};
function App(){var visible=views,s=R.useState(visible[0]?visible[0].id:""),on=s[0],set=s[1];
 R.useEffect(function(){if(!visible.some(function(v){return v.id===on}))set(visible[0]?visible[0].id:"")},[cfg.role,on]);
 R.useEffect(function(){if(!sent){sent=true;say(true,visible.map(function(v){return v.id}))}},[]);
 return h("div",{className:"nxs"},h("header",null,h("strong",null,cfg.brand),h("span",null,cfg.cloud?"Conta real · registros protegidos":"Execução local dos módulos · registros só nesta janela")),
  h("nav",{"aria-label":"Módulos"},visible.map(function(v){return h("button",{key:v.id,type:"button","aria-pressed":v.id===on,onClick:function(){set(v.id)}},v.label)})),
  h("main",null,visible.length?visible.map(function(v){return h("div",{key:v.id,hidden:v.id!==on},h(Guard,{id:v.id},h(v.View,{client:client})))}):h("p",null,"Não há módulos disponíveis para este perfil.")))}
var root=X["react-dom/client"].createRoot(document.getElementById("root"));root.render(h(App));
addEventListener("message",function(e){if(e.source===parent&&e.data&&e.data.nx===cfg.nonce&&e.data.kind==="session-role"){cfg.role=e.data.role==="owner"?"owner":"client";views=loadViews();root.render(h(App))}});
}catch(e){fail(e&&e.message)}})();`;

const CSS = `*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,sans-serif;color:var(--nx-fg,#0f172a);background:var(--nx-bg,#f8fafc)}.nxs>header{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline;padding:14px 16px;background:var(--nx-surface,#fff);border-bottom:1px solid var(--nx-border,#e2e8f0)}.nxs>header span{font-size:12px;color:var(--nx-muted,#64748b)}.nxs>nav{display:flex;gap:8px;padding:10px 16px;overflow-x:auto}.nxs>nav button[aria-pressed=true]{background:var(--nx-primary,#0f172a);color:var(--nx-primary-contrast,#fff)}main{padding:8px 16px 32px}h1{font-size:20px;margin:8px 0}form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin:14px 0;padding:14px;background:var(--nx-surface,#fff);border:1px solid var(--nx-border,#e2e8f0);border-radius:12px}label{display:grid;gap:4px;font-size:13px;color:var(--nx-muted-strong,#334155)}input,select{width:100%;min-width:0;padding:8px 10px;border:1px solid var(--nx-border,#cbd5e1);border-radius:8px;background:var(--nx-surface,#fff);color:var(--nx-fg,#0f172a);font:inherit}button{padding:8px 14px;border:1px solid var(--nx-border,#cbd5e1);border-radius:8px;background:var(--nx-surface,#fff);font:inherit;cursor:pointer;white-space:nowrap}form>button{background:var(--nx-primary,#0f172a);color:var(--nx-primary-contrast,#fff);align-self:end}section{overflow-x:auto}table{width:100%;border-collapse:collapse;background:var(--nx-surface,#fff);font-size:13px}th,td{padding:8px 10px;border-bottom:1px solid var(--nx-border,#e2e8f0);text-align:left;white-space:nowrap}[role=alert]{color:var(--nx-danger,#b91c1c);font-weight:600}`;

type SoftwareTheme = { primary?: string; mode?: "dark" | "light" };
function themeCss(theme?: SoftwareTheme): string {
  const raw = theme?.primary?.trim() ?? "";
  const safe = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(raw) || /^oklch\([0-9.%\s/+-]+\)$/i.test(raw) || /^(?:hsl|rgb)\([0-9.%\s,/-]+\)$/i.test(raw);
  const primary = safe ? raw : "#0f172a";
  const dark = theme?.mode === "dark";
  let contrast = "#fff";
  const hex = /^#([0-9a-f]{6})$/i.exec(primary)?.[1];
  if (hex) {
    const rgb = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    if (0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]! > 0.18) contrast = "#0f172a";
  }
  return `:root{--nx-primary:${primary};--nx-primary-contrast:${contrast};--nx-bg:${dark ? "#111110" : "#f8fafc"};--nx-surface:${dark ? "#1A1A18" : "#fff"};--nx-fg:${dark ? "#f8fafc" : "#0f172a"};--nx-border:${dark ? "#334155" : "#e2e8f0"};--nx-muted:${dark ? "#94a3b8" : "#64748b"};--nx-muted-strong:${dark ? "#cbd5e1" : "#334155"};--nx-danger:${dark ? "#fca5a5" : "#b91c1c"};color-scheme:${dark ? "dark" : "light"}}`;
}

/** Isolated React document. `runtime` is the React bundle text served by the app itself; cloud mode still keeps credentials in the parent. */
export function softwareDocument(files: Record<string, string>, transpile: Transpile, runtime: string, nonce: string, brand: string, options: { cloud?: boolean; role?: "owner" | "admin" | "client"; theme?: SoftwareTheme } = {}): { html: string; modules: string[]; ownerModules: string[] } | { errors: string[] } {
  if (!/^[a-z0-9]{16,40}$/.test(nonce)) return { errors: ["Sessão de execução inválida."] };
  let manifest: Manifest;
  try { manifest = JSON.parse(files["manifest.json"] ?? "") as Manifest; } catch { return { errors: ["Pacote sem manifesto válido."] }; }
  const modules = (manifest.modules ?? []).flatMap(m => {
    const screens = (manifest.screens ?? []).filter(s => s.module === m.id);
    // A module shared by client and owner screens must remain available to both audiences.
    const ownerOnly = screens.length > 0 && screens.every(screen => screen.audience === "owner");
    return typeof m.id === "string" && typeof m.view === "string" && Object.prototype.hasOwnProperty.call(files, m.view)
      ? [{ id: m.id, label: typeof m.label === "string" ? m.label : m.id, view: m.view, audience: ownerOnly ? "owner" as const : "client" as const }]
      : [];
  });
  if (!modules.length || !files["rules/check.js"]) return { errors: ["Pacote sem módulos executáveis."] };
  const linked = linkSoftware(files, transpile);
  if ("errors" in linked) return linked;
  const host = HOST.replace("__CFG__", () => q({ nonce, brand: brand.slice(0, 80), modules, cloud: options.cloud === true, role: options.role ?? "client" })).replace("__CLIENT__", () => inline(memoryClient.toString())).replace("__BRIDGE__", () => inline(frameClient.toString()));
  const title = brand.replace(/[<>&"]/g, "").slice(0, 80);
  return { modules: modules.map(m => m.id), ownerModules: modules.filter(m => m.audience === "owner").map(m => m.id), html: `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https: data: blob:; connect-src 'none'; form-action 'none';"><title>${title}</title><style>${themeCss(options.theme)}${CSS}${files["styles/generative.css"] ?? ""}</style></head><body><div id="root"></div><script>${inline(runtime)}</script><script>${linked.code}</script><script>${host}</script></body></html>` };
}

/** Public host for the modular package. The React frame never receives the app token or direct network access. */
export function softwarePublishedDocument(
  files: Record<string, string>,
  transpile: Transpile,
  projectId: string,
  brand: string,
  theme?: SoftwareTheme,
): { html: string; modules: string[] } | { errors: string[] } {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(projectId)) return { errors: ["Projeto inválido."] };
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join("");
  const child = softwareDocument(files, transpile, "NX_RUNTIME_SENTINEL", nonce, brand, { cloud: true, role: "client", theme });
  if ("errors" in child) return child;
  const safeBrand = brand.replace(/[<>&"]/g, "").slice(0, 80) || "Aplicativo";
  const host = `(function(){
var frame=document.getElementById("nx-modules"),form=document.getElementById("nx-auth"),status=document.getElementById("nx-status"),nameLabel=document.getElementById("nx-name"),nameField=document.querySelector("#nx-name input"),mode=document.getElementById("nx-mode"),switcher=document.getElementById("nx-switch"),logout=document.getElementById("nx-logout"),google=document.getElementById("nx-google");
var project=${q(projectId)},nonce=${q(nonce)},allAllowed=${q(child.modules)},ownerOnly=${q(child.ownerModules)},allowed=allAllowed.filter(function(id){return ownerOnly.indexOf(id)<0}),token="",role="client",last=0,busy=false,blocked=false,key="nx-sess:"+project,childDoc="",runtimeText="";
function say(s){status.textContent=s}
function show(yes){frame.hidden=!yes;form.hidden=yes;logout.hidden=!yes}
function mount(){if(runtimeText&&childDoc){last=0;blocked=false;frame.srcdoc=childDoc.replace("NX_RUNTIME_SENTINEL",runtimeText.replace(/<\\/script/gi,"<\\\\/script"))}}
function sendRole(){if(frame.contentWindow)frame.contentWindow.postMessage({nx:nonce,kind:"session-role",role:role},"*")}
function save(s,r){token=s;role=r==="owner"?"owner":"client";allowed=role==="owner"?allAllowed.slice():allAllowed.filter(function(id){return ownerOnly.indexOf(id)<0});try{localStorage.setItem(key,JSON.stringify({s:s,r:role}))}catch(_){}mount();show(true);say("Conta conectada. Seus registros ficam protegidos pela sessão do aplicativo.");sendRole()}
frame.addEventListener("load",sendRole);
function toggle(){var signup=mode.value==="signup";nameLabel.hidden=!signup;nameField.required=signup;switcher.textContent=signup?"Já tenho conta · Entrar":"Criar uma conta"}
switcher.addEventListener("click",function(){mode.value=mode.value==="signup"?"login":"signup";toggle()});
mode.value="login";toggle();
form.addEventListener("submit",async function(e){e.preventDefault();if(busy)return;busy=true;var data=new FormData(form),action=mode.value;try{say("Validando acesso…");var body=action==="signup"?{a:"signup",p:project,n:String(data.get("name")||""),e:String(data.get("email")||""),pw:String(data.get("password")||"")}:{a:"login",p:project,e:String(data.get("email")||""),pw:String(data.get("password")||"")};var response=await fetch("/api/public/app-auth",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body),cache:"no-store"});var result=await response.json();if(!response.ok||!result.s)throw new Error(result.error||"Não foi possível entrar.");save(result.s,result.r)}catch(err){say(err&&err.message||"Não foi possível entrar.")}finally{busy=false}});
google.addEventListener("click",function(){var ret=location.href.split("#")[0];location.href="/api/public/app-auth?p="+encodeURIComponent(project)+"&r="+encodeURIComponent(ret)});
logout.addEventListener("click",function(){if(busy){say("Aguarde a operação terminar antes de sair.");return}token="";role="client";blocked=false;allowed=allAllowed.filter(function(id){return ownerOnly.indexOf(id)<0});try{localStorage.removeItem(key)}catch(_){}frame.srcdoc="";show(false);say("Sessão encerrada.")});
function respond(id,result,error,unknown){if(frame.contentWindow)frame.contentWindow.postMessage({nx:nonce,kind:"record-result",id:id,result:result||{},error:error||undefined,unknown:!!unknown},"*")}
addEventListener("message",async function(e){if(e.source!==frame.contentWindow||!e.data||e.data.nx!==nonce)return;
if(Array.isArray(e.data.mounted)){if(e.data.ok===false)say((e.data.errors||[]).join(" · ")||"Um módulo não abriu corretamente.");return}
if(e.data.kind!=="records")return;
var id=String(e.data.id),body=e.data.body;
if(!token){respond(id,null,"Entre na sua conta para acessar os registros.");return}
if(!/^\\d{1,8}$/.test(id)||Number(id)<=last||busy||!body||typeof body!=="object"){respond(id,null,"Operação inválida ou em andamento.");return}
last=Number(id);
var action=body.a,entities=action==="list"?body.e:[body.e];
if(!["list","put","del"].includes(action)||!Array.isArray(entities)&&action==="list"||!Array.isArray(entities)||!entities.length||entities.some(function(x){return typeof x!=="string"||allowed.indexOf(x)<0})){respond(id,null,"Módulo ou operação não autorizado.");return}
if(blocked&&action!=="list"){respond(id,null,"Confira o registro e atualize a página antes de fazer outra alteração.");return}
if(action!=="list"&&(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(String(body.id||"")))){respond(id,null,"Registro inválido.");return}
if(action==="put"&&(!body.row||typeof body.row!=="object"||Array.isArray(body.row)||Object.keys(body.row).length>60||Object.keys(body.row).some(function(k){return !/^[a-z][a-z0-9_]{0,62}$/.test(k)}))){respond(id,null,"Campos inválidos.");return}
busy=true;var controller=new AbortController(),timer=setTimeout(function(){controller.abort()},25000);try{var response=await fetch("/api/public/app-records",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+token},body:JSON.stringify(Object.assign({},body,{p:project})),signal:controller.signal,cache:"no-store",redirect:"error"});var result=await response.json();if(response.status===401){respond(id,null,result.error||"Sessão expirada.");token="";role="client";blocked=false;allowed=allAllowed.filter(function(x){return ownerOnly.indexOf(x)<0});try{localStorage.removeItem(key)}catch(_){}frame.srcdoc="";show(false);say("Sessão expirada. Entre novamente.");return}if(!response.ok||result.error){var unknown=action!=="list"&&response.status>=500;if(unknown)blocked=true;respond(id,null,result.error||"Não foi possível concluir.",unknown)}else if(action!=="list"&&result.ok!==true){blocked=true;respond(id,null,"Não foi possível confirmar a operação.",true)}else respond(id,result)}catch(_){if(action!=="list")blocked=true;respond(id,null,"Não foi possível confirmar a operação. Confira os registros antes de tentar novamente.",action!=="list")}finally{clearTimeout(timer);busy=false}
});
childDoc=${q(child.html)};
fetch("/nx-react-runtime.js",{cache:"force-cache"}).then(function(r){if(!r.ok)throw new Error("runtime");return r.text()}).then(function(runtime){runtimeText=runtime;mount()}).catch(function(){say("Não foi possível carregar o runtime do aplicativo.")});
try{var fragment=new URLSearchParams(location.hash.slice(1)),googleToken=fragment.get("nx_s"),googleError=fragment.get("nx_err");if(googleToken){history.replaceState(null,"",location.pathname+location.search)}else if(googleError){history.replaceState(null,"",location.pathname+location.search);say(googleError)}var saved=JSON.parse(localStorage.getItem(key)||"null"),session=googleToken||(saved&&saved.s);if(session){fetch("/api/public/app-auth",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({a:"me",s:session}),cache:"no-store"}).then(async function(r){var d=await r.json();if(r.ok)save(session,d.r);else{localStorage.removeItem(key);say("Entre para acessar o aplicativo.")}}).catch(function(){say("Entre para acessar o aplicativo.")})}}catch(_){}
})();`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="index,follow"><meta name="description" content="${safeBrand}"><title>${safeBrand}</title><style>${themeCss(theme)}*{box-sizing:border-box}body{margin:0;background:var(--nx-bg,#f8fafc);color:var(--nx-fg,#0f172a);font:15px/1.5 system-ui,sans-serif}.shell{max-width:1200px;margin:auto;padding:18px}.top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}.brand{font-weight:700;font-size:20px}.muted{color:var(--nx-muted,#64748b);font-size:13px}form{max-width:420px;margin:7vh auto;padding:24px;background:var(--nx-surface,#fff);border:1px solid var(--nx-border,#e2e8f0);border-radius:16px;display:grid;gap:12px}label{display:grid;gap:5px;font-size:13px;color:var(--nx-muted-strong,#334155)}input{padding:11px;border:1px solid var(--nx-border,#cbd5e1);border-radius:8px;background:var(--nx-surface,#fff);color:var(--nx-fg,#0f172a);font:inherit}button{padding:10px 14px;border:1px solid var(--nx-border,#cbd5e1);border-radius:8px;background:var(--nx-surface,#fff);color:var(--nx-fg,#0f172a);font:inherit;cursor:pointer}button[type=submit]{background:var(--nx-primary,#0f172a);color:var(--nx-primary-contrast,#fff)}iframe{width:100%;height:calc(100vh - 95px);min-height:620px;border:1px solid var(--nx-border,#e2e8f0);border-radius:14px;background:var(--nx-surface,#fff)}#nx-status{min-height:22px;color:var(--nx-muted,#64748b);font-size:13px}#nx-logout{font-size:13px}</style></head><body><div class="shell"><header class="top"><div><div class="brand">${safeBrand}</div><div class="muted">Aplicativo modular Nexora</div></div><button id="nx-logout" hidden type="button">Sair da conta</button></header><p id="nx-status" role="status">Entre ou crie sua conta para acessar os módulos.</p><form id="nx-auth"><input id="nx-mode" type="hidden" value="login"><label id="nx-name" hidden>Nome<input name="name" autocomplete="name" minlength="2" maxlength="80"></label><label>E-mail<input name="email" type="email" autocomplete="email" required maxlength="255"></label><label>Senha<input name="password" type="password" autocomplete="current-password" required minlength="6" maxlength="128"></label><button type="submit">Continuar</button><button id="nx-google" type="button">Continuar com Google</button><button id="nx-switch" type="button">Criar uma conta</button></form><iframe id="nx-modules" title="Módulos do aplicativo" sandbox="allow-scripts allow-forms" referrerpolicy="no-referrer" hidden></iframe></div><script>${host}</script></body></html>`;
  return { html, modules: child.modules };
}
