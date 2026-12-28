/**
 * NEXORA — CODEGEN BRIDGE (Execution Engine).
 *
 * Compila, EM PROCESSO, o mesmo contrato materializado (páginas + seções +
 * manifest) que o Preview consome, produzindo os arquivos reais do projeto
 * ANTES da execução. Sem isto, o Execution Engine recebia `[]` e a validação
 * era feita sobre um projeto inexistente.
 *
 * É o MESMO compilador usado por `project-codegen.server.ts` — paridade
 * Preview ↔ código gerado por construção, não por coincidência.
 */
import { compileSemanticSystem } from "../codegen/semantic-codegen";
import { normalizeSemanticSystem, type RawPage } from "../codegen/semantic-normalizer";
import type { GeneratedProjectFile } from "./execution-sandbox.server";

type AnyRec = Record<string, unknown>;

export type BridgeResult =
  | { ok: true; files: GeneratedProjectFile[]; pages: number }
  | { ok: false; code: string; reason: string; files: GeneratedProjectFile[] };

function slugOf(page: AnyRec, index: number): string {
  const raw = String(page["slug"] ?? page["route"] ?? "").trim().toLowerCase();
  const cleaned = raw.replace(/^\/+|\/+$/g, "");
  return cleaned || (index === 0 ? "home" : `page-${index + 1}`);
}

/** Converte páginas do blueprint (mesma forma persistida em builder_pages). */
export function blueprintToRawPages(pages: AnyRec[]): RawPage[] {
  return pages.map((page, i) => {
    const sections = Array.isArray(page["sections"]) ? (page["sections"] as AnyRec[]) : [];
    const meta = (page["meta"] && typeof page["meta"] === "object" ? (page["meta"] as AnyRec) : {}) as AnyRec;
    return {
      id: `mem-${i}`,
      slug: slugOf(page, i),
      title: String(page["title"] ?? page["slug"] ?? page["route"] ?? "Página"),
      order_index: i,
      meta: { type: page["kind"] ?? page["type"] ?? null, module: page["module"] ?? null, ...meta },
      components: sections.map((section, idx) => {
        const { kind: _kind, ...content } = section;
        return { type: String(section["kind"] ?? "section"), content: content as AnyRec, order_index: idx };
      }),
    };
  });
}

/**
 * Gera os arquivos reais do aplicativo a partir do spec materializado.
 * Falha de compilação NUNCA vira sucesso: retorna `ok: false` com o código.
 */
export function compileApplicationFiles(args: {
  projectName: string;
  manifest: AnyRec;
  pages: AnyRec[];
}): BridgeResult {
  try {
    const rawPages = blueprintToRawPages(args.pages);
    const system = normalizeSemanticSystem({
      projectName: args.projectName,
      manifest: args.manifest,
      pages: rawPages,
    });
    const { files } = compileSemanticSystem(system);
    return {
      ok: true,
      pages: rawPages.length,
      files: files.map((f) => ({ path: f.path, content: f.content })),
    };
  } catch (e) {
    const err = e as { code?: string; message?: string };
    return {
      ok: false,
      code: err.code ?? "CODEGEN_FAILED",
      reason: err.message ?? String(e),
      files: [],
    };
  }
}
