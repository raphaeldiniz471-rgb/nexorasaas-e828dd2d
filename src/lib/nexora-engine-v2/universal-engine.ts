/**
 * Block 4: single entry prompt → Universal IR → factual content → compiled screens.
 * Opt-in and additive: the Creator keeps the current engine until account/cloud bindings exist here.
 */
import { buildUniversalIR, type BuildIRInput } from "./ir/builder";
import type { UniversalIR } from "./ir/schema";
import { adaptPromptContent } from "./universal/adapter";
import type { PublicContentInput } from "./universal/content";
import { compileUniversalProject, type CompiledUniversalProject } from "./universal-compiler";
import { buildBriefing } from "./core/briefing";

export interface UniversalEngineInput extends BuildIRInput {
  /** Storage namespace on the device; defaults to a slug of the brand. */
  projectKey?: string;
  /** false = structural preview without the local runtime. */
  executable?: boolean;
}
export type UniversalEngineResult =
  | { ok: true; ir: UniversalIR; content: PublicContentInput; project: CompiledUniversalProject }
  | { ok: false; stage: "read" | "compile"; issues: string[] };

export function universalProjectKey(brand: string): string {
  const slug = brand.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
  return slug || "projeto";
}

/** Never throws: an unreadable request or a rejected compilation comes back as issues. */
export function runUniversalEngine(input: UniversalEngineInput): UniversalEngineResult {
  let ir: UniversalIR;
  try {
    // The briefing reader already names the business ("chamada X", "para a X"); an explicit brand still wins.
    const named = input.brand?.trim() || buildBriefing(input.prompt, {}).businessName?.replace(/[.:;,\s]+$/, "").trim();
    ir = buildUniversalIR(named && named.length >= 2 ? { ...input, brand: named } : input);
  } catch (error) {
    return { ok: false, stage: "read", issues: [error instanceof Error ? error.message : "Leitura do pedido falhou."] };
  }
  const content = adaptPromptContent(input.prompt, ir);
  const compiled = compileUniversalProject({ ir, content, ...(input.executable === false ? {} : { runtime: { projectKey: input.projectKey ?? universalProjectKey(ir.meta.brand) } }) });
  if (!compiled.ok) return { ok: false, stage: "compile", issues: compiled.issues };
  return { ok: true, ir, content, project: compiled.project };
}
