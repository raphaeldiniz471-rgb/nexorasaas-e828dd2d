/** Phase 2, step 1: links the compiled source package into one script and a self-contained document that
 * runs the React modules inside a scripts-only frame (no origin, no network, no Nexora session).
 * Records live in the frame's memory; this is a local run of the modules, never the published app or cloud data. */
export type Transpile = (source: string, path: string) => string;
import { BUDGET_NAME, createSoftwareBudget, instrumentSoftware } from "./software-budget";
import { frameClient } from "./software-bridge";
type Manifest = { modules?: { id?: unknown; label?: unknown; view?: unknown }[] };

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
  return { code: `(function(){const ${BUDGET_NAME}=(${createSoftwareBudget.toString()})();var D={${table.join(",\n")}},X=globalThis.__nxReact||{},E=${q(EXTERNAL)},C={};function load(id){if(C[id])return C[id].exports;var d=D[id];if(!d)throw new Error("Módulo ausente: "+id);var m=C[id]={exports:{}};d[0](function(s){var t=d[1][s];if(t)return load(t);if(E.indexOf(s)>=0&&X[s])return X[s];throw new Error("Importação não permitida: "+s)},m,m.exports);return m.exports}globalThis.__nxLoad=load})();` };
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
var views=cfg.modules.map(function(m){return{id:m.id,label:m.label,View:load(m.view).View}});
function Guard(p){R.Component.call(this,p);this.state={e:null}}
Guard.prototype=Object.create(R.Component.prototype);Guard.prototype.constructor=Guard;
Guard.getDerivedStateFromError=function(e){return{e:e}};
Guard.prototype.componentDidCatch=function(e){var id=this.props.id;if(failed.indexOf(id)<0)failed.push(id);fail(id+": "+(e&&e.message))};
Guard.prototype.render=function(){var self=this;if(!this.state.e)return this.props.children;return h("div",{role:"alert",className:"nx-module-error"},h("p",null,"Este módulo falhou ao abrir."),h("button",{type:"button",onClick:function(){var id=self.props.id,idx=failed.indexOf(id);if(idx>=0)failed.splice(idx,1);errs=errs.filter(function(message){return message.indexOf(id+": ")!==0});self.setState({e:null});say(true,views.map(function(v){return v.id}))}},"Tentar recarregar módulo"))};
function App(){var s=R.useState(views[0]?views[0].id:""),on=s[0],set=s[1];
 R.useEffect(function(){if(!sent){sent=true;say(true,views.map(function(v){return v.id}))}},[]);
 return h("div",{className:"nxs"},h("header",null,h("strong",null,cfg.brand),h("span",null,cfg.cloud?"Conta real · alterações exigem sua confirmação":"Execução local dos módulos · registros só nesta janela")),
  h("nav",{"aria-label":"Módulos"},views.map(function(v){return h("button",{key:v.id,type:"button","aria-pressed":v.id===on,onClick:function(){set(v.id)}},v.label)})),
  h("main",null,views.map(function(v){return h("div",{key:v.id,hidden:v.id!==on},h(Guard,{id:v.id},h(v.View,{client:client})))})))}
X["react-dom/client"].createRoot(document.getElementById("root")).render(h(App));
}catch(e){fail(e&&e.message)}})();`;

const CSS = `*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,sans-serif;color:#0f172a;background:#f8fafc}.nxs>header{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline;padding:14px 16px;background:#fff;border-bottom:1px solid #e2e8f0}.nxs>header span{font-size:12px;color:#64748b}.nxs>nav{display:flex;gap:8px;padding:10px 16px;overflow-x:auto}.nxs>nav button[aria-pressed=true]{background:#0f172a;color:#fff}main{padding:8px 16px 32px}h1{font-size:20px;margin:8px 0}form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin:14px 0;padding:14px;background:#fff;border:1px solid #e2e8f0;border-radius:12px}label{display:grid;gap:4px;font-size:13px;color:#334155}input,select{width:100%;min-width:0;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit}button{padding:8px 14px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;font:inherit;cursor:pointer;white-space:nowrap}form>button{background:#0f172a;color:#fff;align-self:end}section{overflow-x:auto}table{width:100%;border-collapse:collapse;background:#fff;font-size:13px}th,td{padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:left;white-space:nowrap}[role=alert]{color:#b91c1c;font-weight:600}`;

/** Self-contained run document for a scripts-only frame. `runtime` is the React bundle text served by the app itself. */
export function softwareDocument(files: Record<string, string>, transpile: Transpile, runtime: string, nonce: string, brand: string, options: { cloud?: boolean } = {}): { html: string; modules: string[] } | { errors: string[] } {
  if (!/^[a-z0-9]{16,40}$/.test(nonce)) return { errors: ["Sessão de execução inválida."] };
  let manifest: Manifest;
  try { manifest = JSON.parse(files["manifest.json"] ?? "") as Manifest; } catch { return { errors: ["Pacote sem manifesto válido."] }; }
  const modules = (manifest.modules ?? []).flatMap(m => typeof m.id === "string" && typeof m.view === "string" && Object.prototype.hasOwnProperty.call(files, m.view) ? [{ id: m.id, label: typeof m.label === "string" ? m.label : m.id, view: m.view }] : []);
  if (!modules.length || !files["rules/check.js"]) return { errors: ["Pacote sem módulos executáveis."] };
  const linked = linkSoftware(files, transpile);
  if ("errors" in linked) return linked;
  const host = HOST.replace("__CFG__", () => q({ nonce, brand: brand.slice(0, 80), modules, cloud: options.cloud === true })).replace("__CLIENT__", () => inline(memoryClient.toString())).replace("__BRIDGE__", () => inline(frameClient.toString()));
  const title = brand.replace(/[<>&"]/g, "").slice(0, 80);
  return { modules: modules.map(m => m.id), html: `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; form-action 'none';"><title>${title}</title><style>${CSS}</style></head><body><div id="root"></div><script>${inline(runtime)}</script><script>${linked.code}</script><script>${host}</script></body></html>` };
}
