/**
 * SEGUNDA LINHA DE DEFESA — renderer.
 *
 * Mesmo que algo escape das etapas anteriores, o renderer nunca exibe texto
 * cuja proveniência seja system_instruction ou builder_instruction.
 */
import { classifyContentFragment } from "./detector";
import { NEVER_RENDER, type ContentProvenance } from "./types";

export const isRenderableProvenance = (p?: ContentProvenance | string | null): boolean =>
  !p || !NEVER_RENDER.includes(p as ContentProvenance);

/** Texto seguro para exibição: devolve "" quando o fragmento é instrução. */
export function guardRenderText(text: unknown, provenance?: string | null): string {
  if (typeof text !== "string") return "";
  if (!isRenderableProvenance(provenance)) return "";
  const t = text.trim();
  if (t.length < 3) return t;
  return classifyContentFragment(t).classification === "leak" ? "" : text;
}

/** Aplica a defesa recursivamente sobre qualquer objeto de conteúdo. */
export function guardRenderData<T>(data: T): T {
  const NON_CONTENT = /^(id|type|kind|variant|href|src|url|icon|class|className|style|color|align|size|slug)$/i;
  const walk = (node: unknown, key: string): unknown => {
    if (typeof node === "string") return NON_CONTENT.test(key) ? node : guardRenderText(node);
    if (Array.isArray(node)) return node.map((v) => walk(v, key));
    if (node && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) out[k] = walk(v, k);
      return out;
    }
    return node;
  };
  return walk(data, "root") as T;
}
