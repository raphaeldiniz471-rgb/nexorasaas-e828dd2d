/** Phase 2 inspector (pure). The owner's browser opens the built app in an isolated frame and reports what it saw;
 * the report can only send a free design back to the native screen, never grant, save or change data. */
import { z } from "zod";
import type { SemanticPlan } from "./semantic-contract";
import { auditCompiledApp } from "./visual-compiler";
import { applySaasSynthesis } from "../universal/saas-bridge";
import type { UniversalSynthesis } from "../universal/synthesis";

export const INSPECT_WIDTHS = [1280, 351] as const;
export const INSPECT_ROUNDS = 2;

/** Stable fingerprint tying a report to the exact document that was opened. */
export function docHash(html: string): string {
  let a = 0x811c9dc5, b = 5381;
  for (let i = 0; i < html.length; i++) { const c = html.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0") + html.length.toString(16);
}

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
  setTimeout(function(){requestAnimationFrame(function(){var r={id:sc.id.slice(0,80),owner:sc.dataset.nxAud==="owner",shown:false,empty:false,overflow:0,dead:0,list:true,form:true,free:false,shell:false};
   try{r.shown=getComputedStyle(sc).display!=="none";r.free=!!sc.querySelector("[data-nx-universal]");r.shell=!!sc.querySelector(".nu-shell");
    if(r.shown){r.empty=!(sc.innerText||"").trim();r.overflow=Math.max(0,Math.round(document.documentElement.scrollWidth-W));
     r.dead=[].filter.call(sc.querySelectorAll('a[href^="#s-"]'),function(a){return !document.getElementById(a.getAttribute("href").slice(1))}).length;
     var l=sc.querySelector("[data-nx-list]");if(l)r.list=seen(l);
     var b=[].filter.call(sc.querySelectorAll("[data-nx-new]"),seen)[0];
     if(b){b.click();var d=document.querySelector("dialog[open]");r.form=!!d||[].some.call(sc.querySelectorAll("form"),seen);if(d&&d.close)d.close()}}
   }catch(e){push("probe: "+(e&&e.message))}
   out.push(r);next()})},60)}
 next()}
if(document.readyState==="complete")setTimeout(run,350);else addEventListener("load",function(){setTimeout(run,350)});
})();`;

/** Inspection copy: the probe goes first so it sees every later error. A doc that already carries the app marker is refused. */
export function withProbe(html: string, nonce: string): string | null {
  if (!/^[a-z0-9]{16,40}$/.test(nonce) || /<meta name="nx-app"/.test(html)) return null;
  const at = html.search(/<head[^>]*>/i);
  if (at < 0) return null;
  const end = html.indexOf(">", at) + 1;
  return html.slice(0, end) + `<script>${PROBE.replace("__NX_NONCE__", nonce)}</script>` + html.slice(end);
}

const screenSchema = z.object({ id: z.string().max(80), owner: z.boolean(), shown: z.boolean(), empty: z.boolean(), overflow: z.number().int().min(0).max(100000), dead: z.number().int().min(0).max(1000), list: z.boolean(), form: z.boolean(), free: z.boolean(), shell: z.boolean() }).strict();
export const inspectionSchema = z.object({
  unavailable: z.boolean().optional(),
  runs: z.array(z.object({ width: z.number().int().min(200).max(4000), errors: z.array(z.string().max(160)).max(8), screens: z.array(screenSchema).max(40) }).strict()).max(INSPECT_WIDTHS.length),
}).strict();
export type Inspection = z.infer<typeof inspectionSchema>;

export type Finding = { screen: string | null; kind: "error" | "hidden" | "empty" | "overflow" | "dead_link" | "list" | "form"; width: number; free: boolean; shell: boolean };
/** Owner-only screens stay closed without an owner session, so they are not judged here. */
export function findings(report: Inspection): Finding[] {
  const out: Finding[] = [];
  for (const run of report.runs) {
    if (run.errors.length) out.push({ screen: null, kind: "error", width: run.width, free: run.screens.some(s => s.free), shell: run.screens.some(s => s.shell) });
    for (const s of run.screens) {
      if (s.owner) continue;
      const add = (kind: Finding["kind"]) => out.push({ screen: s.id.replace(/^s-/, ""), kind, width: run.width, free: s.free, shell: s.shell });
      if (!s.shown) { add("hidden"); continue; }
      if (s.empty) add("empty");
      if (s.overflow > 2) add("overflow");
      if (s.dead) add("dead_link");
      if (!s.list) add("list");
      if (!s.form) add("form");
    }
  }
  return out;
}

const dataOf = (html: string): Record<string, unknown> => { try { return JSON.parse(html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}") as Record<string, unknown>; } catch { return {}; } };
const composition = (html: string) => (dataOf(html)["universal"] as { composition?: UniversalSynthesis } | undefined)?.composition ?? null;
export const hasFreeDesign = (html: string) => !!composition(html);

/** Self-heal: the free design of a failing part is removed and that part returns to the native screen.
 * `all` (second round, or an execution error) drops every free part. Returns null when nothing can be removed. */
export function cureSaas(native: string, current: string, plan: SemanticPlan, prompt: string, found: Finding[], all: boolean): { html: string; removed: string[] } | null {
  const comp = composition(current), brand = String(dataOf(current)["brand"] ?? "");
  if (!comp || !native || !found.length) return null;
  const everything = () => ({ html: native, removed: [...comp.screens.map(s => s.id), ...(comp.shell ? ["shell"] : [])] });
  if (all || found.some(f => f.kind === "error")) return everything();
  const bad = new Set(found.filter(f => f.free && f.screen).map(f => (f.screen as string).replace(/-/g, "_")));
  const dropShell = !!comp.shell && found.some(f => f.shell && !f.free);
  const keep = comp.screens.filter(s => !bad.has(s.id));
  if (keep.length === comp.screens.length && !dropShell) return null;
  const removed = [...comp.screens.filter(s => bad.has(s.id)).map(s => s.id), ...(dropShell ? ["shell"] : [])];
  if (!keep.length && (dropShell || !comp.shell)) return { html: native, removed };
  const used = new Set(keep.flatMap(s => s.nodes.flatMap(n => n.binding ? [n.binding] : [])));
  const { shell, ...rest } = comp;
  const next = { ...rest, screens: keep, bindings: comp.bindings.filter(b => used.has(b.id)), ...(shell && !dropShell ? { shell } : {}) };
  const out = keep.length ? applySaasSynthesis(native, next, plan, brand, prompt) : null;
  // A partial removal that does not rebuild cleanly falls back to the whole native app instead of delivering a doubtful mix.
  return out && !auditCompiledApp(out, plan, prompt).length ? { html: out, removed } : everything();
}

const KIND: Record<Finding["kind"], string> = { error: "erro ao abrir o sistema", hidden: "a tela não abriu", empty: "a tela abriu vazia", overflow: "o conteúdo passou da largura da tela", dead_link: "um botão levava a uma tela inexistente", list: "a lista de registros não apareceu", form: "o botão de novo registro não abriu o formulário" };
export type InspectionState = { status: "passed" | "healed" | "accepted" | "skipped"; rounds: number; screens: number; removed: string[]; open: Finding[] };
/** Lines for the delivery report: only what the inspection opened and what it changed. */
export function inspectionLines(state: InspectionState | null | undefined, plan: SemanticPlan): string[] {
  if (!state || state.status === "skipped") return ["Teste automático não executado neste navegador: as telas não foram abertas antes da entrega."];
  const label = (id: string | null) => plan.semantic.screens.find(s => s.id === id || s.id.replace(/-/g, "_") === id)?.label ?? (id === "shell" ? "Menu do sistema" : "Sistema");
  const L = [`Teste automático: ${state.screens} ${state.screens === 1 ? "tela aberta" : "telas abertas"} em computador (1280px) e celular (351px)${state.open.length ? "" : ", sem erro, tela vazia ou conteúdo cortado"}.`];
  if (state.removed.length) L.push(`Correção automática: voltou ao desenho padrão — ${[...new Set(state.removed.map(label))].join(", ")}.`);
  for (const f of state.open.slice(0, 8)) L.push(`Não corrigido: ${label(f.screen)} — ${KIND[f.kind]} (${f.width}px).`);
  return L;
}
