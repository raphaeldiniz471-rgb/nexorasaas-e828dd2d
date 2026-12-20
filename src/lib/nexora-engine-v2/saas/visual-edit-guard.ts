import { auditSaasSynthesis, SAAS_SYNTHESIS_RUNTIME } from "../universal/saas-bridge";
import { SAAS_RUNTIME } from "./runtime";

const compiled = (html: string) => /data-compiler=["']nexora\.visual\.v1["']/.test(html);
const scripts = (html: string) => [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
const hasId = (attrs: string, id: string) => new RegExp(`\\bid=["']${id}["']`).test(attrs);

/** Visual tools may change presentation, never the compiled executor or record mappings. */
export function guardCompiledVisualEdit(next: string, previous: string): void {
  if (!compiled(next) && !compiled(previous)) return;
  if (!compiled(next) || !compiled(previous)) throw new Error("A edição não pode remover a identidade do aplicativo.");
  const parts = scripts(next), before = scripts(previous);
  const runtime = parts.find(([, attrs]) => hasId(attrs ?? "", "nx-runtime"));
  const data = parts.find(([, attrs]) => hasId(attrs ?? "", "nx-data"));
  const original = before.find(([, attrs]) => hasId(attrs ?? "", "nx-data"));
  const extra = parts.find(([, attrs]) => hasId(attrs ?? "", "nx-universal-synthesis"));
  const priorExtra = before.find(([, attrs]) => hasId(attrs ?? "", "nx-universal-synthesis"));
  if ((extra || priorExtra) && (extra?.[2] !== SAAS_SYNTHESIS_RUNTIME || priorExtra?.[2] !== SAAS_SYNTHESIS_RUNTIME)) throw new Error("Edição bloqueada: executor da síntese alterado.");
  if (parts.length !== (extra ? 3 : 2) || runtime?.[2] !== SAAS_RUNTIME || !data || !/\btype=["']application\/json["']/.test(data[1] ?? "")) {
    throw new Error("Edição bloqueada: alteraria o funcionamento do aplicativo. A versão anterior foi preservada.");
  }
  if (extra && data) {
    try {
      const d = JSON.parse(data[2] ?? ""), plan = { requirements: { entities: d.ent, routes: d.routes, dash: d.dash || [] }, semantic: d.semantic };
      if (auditSaasSynthesis(next, plan, "").issues.length) throw new Error("Composição alterada");
    } catch { throw new Error("Edição bloqueada: composição ou fontes da síntese alteradas."); }
  }
  if (!original || data[2] !== original[2]) throw new Error("A edição visual não pode alterar contas, campos ou tabelas do aplicativo.");
}