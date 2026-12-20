/**
 * Block 4: single entry prompt → Universal IR → factual content → compiled screens.
 * `runUniversalCreation` is the Creator entry; `runUniversalEngine` (own compiler) stays opt-in until account/cloud bindings exist here.
 */
import { buildUniversalIR, type BuildIRInput } from "./ir/builder";
import type { UniversalIR } from "./ir/schema";
import { adaptPromptContent } from "./universal/adapter";
import type { PublicContentInput } from "./universal/content";
import type { UniversalSynthesis } from "./universal/synthesis";
import type { UniversalDesignInput } from "./universal/design";
import { compileUniversalProject, type CompiledUniversalProject } from "./universal-compiler";
import { buildBriefing } from "./core/briefing";
import { runEngineV2, type V2Input, type V2Result } from "./index";

export interface UniversalEngineInput extends BuildIRInput {
  /** Storage namespace on the device; defaults to a slug of the brand. */
  projectKey?: string;
  /** Free composition returned by the server synthesizer; never executable model code. */
  synthesis?: UniversalSynthesis;
  /** false = structural preview without the local runtime. */
  executable?: boolean;
  /** Private screens run as a management preview on this device (no account, no cloud). */
  privatePreview?: boolean;
  /** Explicit visual direction per axis; the rest comes from the project and the request wording. */
  design?: UniversalDesignInput;
  /** Public https picture for the home hero, supplied by the owner. */
  cover?: string;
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
  const content = { ...adaptPromptContent(input.prompt, ir), ...(input.cover ? { cover: input.cover } : {}) };
  const compiled = compileUniversalProject({ ir, content, prompt: input.prompt, ...(input.synthesis ? { synthesis: input.synthesis } : {}), ...(input.design ? { design: input.design } : {}), ...(input.executable === false ? {} : { runtime: { projectKey: input.projectKey ?? universalProjectKey(ir.meta.brand), ...(input.privatePreview ? { privatePreview: true } : {}) } }) });
  if (!compiled.ok) return { ok: false, stage: "compile", issues: compiled.issues };
  return { ok: true, ir, content, project: compiled.project };
}

/** Contract summary the Creator logs for each creation; null when the request could not be read into a contract. */
export interface UniversalContract { lane: string; kind: string; families: string[]; capabilities: string[]; serverEnforced: string[]; unmet: string[] }
export type UniversalCreation = V2Result & { contract: UniversalContract | null };

/**
 * Creator entry: the universal contract is read first, then the project is built by the proven
 * builders (accounts, cloud records, photos and per-project design), never by one shared visual.
 * A contract failure never blocks creation.
 */
export function runUniversalCreation(input: V2Input): UniversalCreation {
  let contract: UniversalContract | null = null;
  try {
    const named = input.projectName && input.projectName !== "Novo projeto" ? input.projectName.trim() : "";
    const ir = buildUniversalIR({ prompt: input.prompt, ...(named.length >= 2 ? { brand: named } : {}), ...(input.userImages ? { userImages: input.userImages } : {}), ...(input.blueprint ? { reference: input.blueprint } : {}) });
    contract = { lane: ir.meta.intentLane, kind: ir.meta.primaryKind, families: [...new Set(ir.modules.map((m) => m.block))], capabilities: ir.capabilities.resolved, serverEnforced: ir.capabilities.serverEnforced, unmet: ir.capabilities.unmetConditions.map((u) => `${u.capability}: ${u.reason}`) };
  } catch { /* contract is advisory: creation proceeds */ }
  const built = runEngineV2(input);
  return { ...built, stages: [contract ? "universal:contract" : "universal:no-contract", ...built.stages], contract };
}

