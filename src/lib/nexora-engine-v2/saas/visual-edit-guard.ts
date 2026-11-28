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
  if (parts.length !== 2 || runtime?.[2] !== SAAS_RUNTIME || !data || !/\btype=["']application\/json["']/.test(data[1] ?? "")) {
    throw new Error("Edição bloqueada: alteraria o funcionamento do aplicativo. A versão anterior foi preservada.");
  }
  if (!original || data[2] !== original[2]) throw new Error("A edição visual não pode alterar contas, campos ou tabelas do aplicativo.");
}