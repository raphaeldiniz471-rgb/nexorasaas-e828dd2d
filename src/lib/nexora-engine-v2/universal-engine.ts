/**
 * Block 4: single entry prompt → Universal IR → factual content → compiled screens.
 * `runUniversalCreation` is the Creator entry; `runUniversalEngine` (own compiler) stays opt-in until account/cloud bindings exist here.
 */
import { buildUniversalIR, type BuildIRInput } from "./ir/builder";
import { readIntent } from "./universal-intent";
import type { UniversalIR } from "./ir/schema";
import { adaptPromptContent } from "./universal/adapter";
import type { PublicContentInput } from "./universal/content";
import { safeJSON } from "./universal/content";
import type { UniversalSynthesis } from "./universal/synthesis";
import type { UniversalDesignInput } from "./universal/design";
import { compileUniversalProject, type CompiledUniversalProject } from "./universal-compiler";
import { buildBriefing } from "./core/briefing";
import { runEngineV2, type V2Input, type V2Result } from "./index";
import { compileSemanticApp, auditCompiledApp } from "./saas/visual-compiler";
import { compileSoftwarePackage } from "./universal/software";
import { withNativeBusiness } from "./saas/native-business";
import { validateSemantic, SEMANTIC_VERSION, type SemanticContract, type SemanticPlan } from "./saas/semantic-contract";
import type { Entity, Requirements } from "./structure";
import type { UniversalDesignTokens } from "./universal-compiler";
import { compileUniversalDelivery, isDeliveryApplication } from "./universal/application/delivery-compiler";
import { compileUniversalBooking, isBookingApplication } from "./universal/application/booking-compiler";
import { compileUniversalModular, isModularApplication } from "./universal/application/modular-compiler";
import { compileUniversalScreens, isScreensApplication } from "./universal/application/screens-compiler";
import { compileUniversalTabs, isTabsApplication } from "./universal/application/tabs-compiler";
import { compileUniversalChameleon, isChameleonApplication } from "./universal/application/chameleon-compiler";
import { compileUniversalChameleonTabs, isChameleonTabsApplication } from "./universal/application/chameleon-tabs-compiler";
import { compileUniversalMedia, isMediaApplication } from "./universal/application/media-compiler";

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
  const projectedContent: PublicContentInput = compiled.project.commerce ? {
    ...content,
    catalog: compiled.project.commerce.products.map(p => ({
      id: p.id,
      title: p.name,
      ...(p.description ? { description: p.description } : {}),
      ...(p.priceCents !== null ? { price: p.priceCents / 100 } : {}),
    })),
  } : content;
  return { ok: true, ir, content: projectedContent, project: compiled.project };
}

/** Contract summary the Creator logs for each creation; null when the request could not be read into a contract. */
export interface UniversalContract { lane: string; kind: string; families: string[]; capabilities: string[]; serverEnforced: string[]; unmet: string[] }
export type UniversalCreation = V2Result & { contract: UniversalContract | null };

const isModularSoftware = (ir: UniversalIR) =>
  ir.meta.primaryKind === "saas" || ir.meta.intentLane === "saas";

const isInstitutionalWebsite = (ir: UniversalIR) => ir.meta.primaryKind === "website" || ir.meta.intentLane === "site";

const isCommerceProject = (ir: UniversalIR) => ir.meta.primaryKind === "commerce";

function compileUniversalCommerce(ir: UniversalIR, input: V2Input, contract: UniversalContract): UniversalCreation {
  const stages = ["universal:ir", "universal:content", "universal:compile", "universal:commerce", "gate"];
  if (!ir.commerce?.products.length) {
    return { ok: false, reason: "NEEDS_PRODUCTS", stages: ["universal:ir"], contract };
  }

  const validImage = (url: string | undefined): url is string => !!url && /^https:\/\/[^\s"'<>]+$/i.test(url);
  const userImages = (input.userImages ?? []).filter(validImage).slice(0, 20);
  const cover = input.visuals?.hero ?? input.images?.find(validImage) ?? userImages[0];

  const itemImages = new Map(
    Object.entries(input.itemImages ?? {})
      .filter(([name, url]) => !!name.trim() && validImage(url))
      .map(([name, url]) => [name.trim().toLowerCase(), url] as const),
  );
  const commerceIR: UniversalIR = {
    ...ir,
    commerce: {
      ...ir.commerce,
      products: ir.commerce.products.map((product) => ({
        ...product,
        image: product.image ?? itemImages.get(product.name.trim().toLowerCase()) ?? null,
      })),
    },
  };

  const content = adaptPromptContent(input.prompt, commerceIR, { cover, images: userImages });
  const compiled = compileUniversalProject({
    ir: commerceIR,
    content,
    prompt: input.prompt,
    runtime: {
      projectKey: universalProjectKey(input.projectName && input.projectName !== "Novo projeto" ? input.projectName : ir.meta.brand),
    },
  });

  if (!compiled.ok) {
    return { ok: false, reason: `INVALID_UNIVERSAL_COMMERCE: ${compiled.issues.slice(0, 8).join("; ")}`, stages, contract };
  }

  const home = compiled.project.screens.find((screen) => screen.path === "/") ?? compiled.project.screens[0];
  if (!home) return { ok: false, reason: "INVALID_UNIVERSAL_COMMERCE: O compilador não produziu tela inicial.", stages, contract };
  if (!compiled.project.commerce?.products.length) {
    return { ok: false, reason: "INVALID_UNIVERSAL_COMMERCE: projeção comercial compilada ausente.", stages, contract };
  }

  const matches = [...home.html.matchAll(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/g)];
  if (matches.length !== 1 || !matches[0]?.[1]) {
    return { ok: false, reason: "INVALID_UNIVERSAL_COMMERCE: manifesto #nx-data ausente ou ambíguo.", stages, contract };
  }

  try {
    const current = JSON.parse(matches[0][1]) as Record<string, unknown>;
    const legacyItems = compiled.project.commerce.products.map((product) => ({
      name: product.name,
      price: product.priceCents != null ? "R$ " + (product.priceCents / 100).toFixed(2).replace(".", ",") : null,
      description: product.description,
      image: product.image,
    }));
    const manifest = {
      ...current,
      kind: "store",
      items: legacyItems,
      cloud: input.cloud ?? null,
      universalProject: {
        version: compiled.project.version,
        stage: compiled.project.stage,
        design: compiled.project.design,
        tokens: compiled.project.tokens,
        warnings: compiled.project.warnings,
        screens: compiled.project.screens.map((screen) => ({
          id: screen.id,
          path: screen.path,
          access: screen.access,
          fileName: screen.fileName,
          protected: screen.protected,
          devicePreview: screen.devicePreview,
          html: screen.html,
        })),
      },
    };
    const html = home.html.replace(matches[0][0], () => `<script type="application/json" id="nx-data">${safeJSON(manifest)}</script>`);
    if (html.length > 2_000_000 || Buffer.byteLength(html, "utf-8") > 2_000_000) {
      return { ok: false, reason: "UNIVERSAL_COMMERCE_PACKAGE_TOO_LARGE", stages, contract };
    }
    return { ok: true, html, stages, repaired: [], contract };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "INVALID_UNIVERSAL_COMMERCE_MANIFEST", stages, contract };
  }
}


function compileUniversalWebsite(ir: UniversalIR, input: V2Input, contract: UniversalContract): UniversalCreation {

  const validImage = (url: string | undefined): url is string => !!url && /^https:\/\/[^\s"'<>]+$/i.test(url);

  const userImages = (input.userImages ?? []).filter(validImage).slice(0, 20);

  const cover = input.visuals?.hero ?? input.images?.find(validImage) ?? userImages[0];

  const content = adaptPromptContent(input.prompt, ir, { cover, images: userImages });

  const compiled = compileUniversalProject({ ir, content, prompt: input.prompt, ...(input.synthesis ? { synthesis: input.synthesis } : {}), runtime: { projectKey: universalProjectKey(input.projectName && input.projectName !== "Novo projeto" ? input.projectName : ir.meta.brand) } });

  const stages = ["universal:ir", "universal:content", "universal:compile", "universal:website", "gate"];

  if (!compiled.ok) return { ok: false, reason: `INVALID_UNIVERSAL_WEBSITE: ${compiled.issues.slice(0, 8).join("; ")}`, stages, contract };

  const home = compiled.project.screens.find((screen) => screen.path === "/") ?? compiled.project.screens[0];

  if (!home) return { ok: false, reason: "INVALID_UNIVERSAL_WEBSITE: O compilador não produziu telas.", stages, contract };

  const matches = [...home.html.matchAll(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/g)];

  if (matches.length !== 1 || !matches[0]?.[1]) return { ok: false, reason: "INVALID_UNIVERSAL_WEBSITE: manifesto #nx-data ausente ou ambíguo.", stages, contract };

  try {

    const current = JSON.parse(matches[0][1]) as Record<string, unknown>;

    const manifest = { ...current, universalProject: { version: compiled.project.version, stage: compiled.project.stage, design: compiled.project.design, tokens: compiled.project.tokens, warnings: compiled.project.warnings, screens: compiled.project.screens.map((screen) => ({ id: screen.id, path: screen.path, access: screen.access, fileName: screen.fileName, protected: screen.protected, devicePreview: screen.devicePreview, html: screen.html })) } };

    const html = home.html.replace(matches[0][0], `<script type="application/json" id="nx-data">${safeJSON(manifest)}</script>`);

    if (html.length > 2_000_000) return { ok: false, reason: "UNIVERSAL_WEBSITE_PACKAGE_TOO_LARGE", stages, contract };

    return { ok: true, html, stages, repaired: [], contract };

  } catch (error) { return { ok: false, reason: error instanceof Error ? error.message : "INVALID_UNIVERSAL_WEBSITE_MANIFEST", stages, contract }; }

}

/** Convert only validated IR declarations; the prompt is evidence, never a second source of schema. */
export function semanticPlanFromUniversalIR(ir: UniversalIR, prompt: string): SemanticPlan {
  if (!ir.entities.length) throw new Error("INVALID_SOFTWARE_CONTRACT: O software modular precisa declarar ao menos um cadastro.");
  if (ir.entities.some((e) => e.fields.length > 20 || e.label.length > 80 || e.fields.some((f) => f.label.length > 80))) {
    throw new Error("INVALID_SOFTWARE_CONTRACT: O contrato excede os limites de cadastros/campos.");
  }
  const entities: Entity[] = ir.entities.map((e) => ({
    slug: e.slug, label: e.label, singular: e.singular, view: e.view,
    fields: e.fields.map((f) => ({ name: f.name, label: f.label, type: f.type, required: f.required, ...(f.options ? { options: f.options } : {}), ...(f.expr ? { expr: f.expr } : {}) })),
  }));
  const routes: Requirements["routes"] = ir.screens.map((screen) => ({
    path: screen.path, view: screen.entitySlug ? `entity:${screen.entitySlug}` : screen.id,
    label: screen.label, auth: screen.access !== "public",
  }));
  const requirements: Requirements = { entities, routes, dash: [] };
  const semantic: SemanticContract = {
    version: SEMANTIC_VERSION,
    intent: ir.meta.primaryKind === "saas" || ir.meta.intentLane === "saas" ? "saas" : "application",
    questions: [],
    screens: ir.screens.map((screen) => {
      const entity = screen.entitySlug ? ir.entities.find((e) => e.slug === screen.entitySlug) : undefined;
      const kind: SemanticContract["screens"][number]["kind"] = entity ? "list"
        : screen.blocks.includes("dashboard") ? "dashboard"
        : screen.blocks.includes("auth") ? "auth"
        : screen.blocks.includes("presentation") ? "presentation" : "settings";
      return {
        id: screen.id, path: screen.path, label: screen.label, purpose: screen.label, kind,
        access: screen.access === "public" ? "public" : "authenticated",
        entity: entity?.slug ?? null, fields: entity?.fields.map((field) => field.label) ?? [],
        blocks: [], actions: [], composition: null,
        ...(screen.access === "owner" ? { audience: "owner" as const } : {}),
      };
    }),
  };
  const plan = withNativeBusiness({ requirements, semantic }, prompt);
  const expectedRelations = ir.entities.flatMap((entity) => entity.relations.map((relation) => {
    const field = entity.fields.find((candidate) => candidate.name === relation.field);
    const target = ir.entities.find((candidate) => candidate.slug === relation.targetEntity);
    if (!field || !target || relation.cardinality !== "many_to_one" || relation.onDelete !== "restrict") {
      throw new Error("INVALID_SOFTWARE_RELATION: Relação não suportada pelo contrato de negócio.");
    }
    return { entity: entity.label, field: field.label, target: target.label };
  }));
  const actualRelations = plan.semantic.business?.relations ?? [];
  if (actualRelations.length !== expectedRelations.length || expectedRelations.some((expected) =>
    !actualRelations.some((actual) => actual.from.entity === expected.entity && actual.from.field === expected.field && actual.to === expected.target && actual.onDelete === "restrict"))) {
    throw new Error("INVALID_SOFTWARE_RELATION: As relações do IR não puderam ser preservadas integralmente.");
  }
  const issues = validateSemantic(plan.semantic, plan.requirements, prompt);
  if (issues.length) throw new Error(`INVALID_SOFTWARE_CONTRACT: ${issues.slice(0, 8).join("; ")}`);
  return plan;
}

function injectModularPackage(
  html: string,
  ir: UniversalIR,
  plan: SemanticPlan,
  files: Record<string, string>,
  tokens: UniversalDesignTokens,
  design: CompiledUniversalProject["design"],
): string {
  const matches = [...html.matchAll(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/g)];
  if (matches.length !== 1 || !matches[0]?.[1]) throw new Error("INVALID_SOFTWARE_DOCUMENT: #nx-data ausente ou ambíguo.");
  const current = JSON.parse(matches[0][1]) as Record<string, unknown>;
  const manifest = JSON.parse(files["manifest.json"] ?? "{}") as Record<string, unknown>;
  const previousTokens = current.tokens && typeof current.tokens === "object" ? current.tokens as Record<string, unknown> : {};
  const runtimeTokens: Record<string, unknown> = { ...previousTokens, mode: tokens.mode };
  if (tokens.primary) runtimeTokens.primary = tokens.primary;
  else delete runtimeTokens.primary;
  const payload = {
    ...current,
    brand: ir.meta.brand,
    ent: plan.requirements.entities,
    routes: plan.requirements.routes,
    dash: plan.requirements.dash ?? [],
    semantic: plan.semantic,
    software: files,
    softwarePackage: { version: "nexora.software.v1", files },
    softwareManifest: manifest,
    tokens: runtimeTokens,
    designTokens: tokens,
    universalDesign: design,
    irVersion: ir.version,
  };
  const serialized = JSON.stringify(payload).replace(/</g, "\\u003c");
  if (serialized.length > 2_000_000) throw new Error("SOFTWARE_PACKAGE_TOO_LARGE");
  const tag = matches[0][0];
  return html.replace(tag, `<script type="application/json" id="nx-data">${serialized}</script>`);
}

/**
 * Creator entry: software intent is compiled from the validated IR into the same modular
 * package consumed by preview/publication. Non-software projects retain their proven builders.
 */
export function runUniversalCreation(input: V2Input): UniversalCreation {
  if (!input.prompt?.trim()) {
    return { ok: false, reason: "PROMPT_EMPTY", stages: ["universal:ir"], contract: null };
  }

  let ir: UniversalIR | null = null;
  let contract: UniversalContract | null = null;
  try {
    const named = input.projectName && input.projectName !== "Novo projeto" ? input.projectName.trim() : "";
    ir = buildUniversalIR({ prompt: input.prompt, ...(named.length >= 2 ? { brand: named } : {}), ...(input.userImages ? { userImages: input.userImages } : {}), ...(input.blueprint ? { reference: input.blueprint } : {}) });
    contract = { lane: ir.meta.intentLane, kind: ir.meta.primaryKind, families: [...new Set(ir.modules.map((m) => m.block))], capabilities: ir.capabilities.resolved, serverEnforced: ir.capabilities.serverEnforced, unmet: ir.capabilities.unmetConditions.map((u) => `${u.capability}: ${u.reason}`) };
  } catch (error) {
    // An invalid SaaS IR must fail closed; it must never be reinterpreted by the
    // legacy compiler as a different project type.
    if (readIntent(input.prompt).kind === "store") {
      return {
        ok: false,
        reason: `INVALID_UNIVERSAL_IR: ${error instanceof Error ? error.message : "A leitura do contrato universal da loja falhou."}`,
        stages: ["universal:ir"],
        contract,
      };
    }
    if (readIntent(input.prompt).kind === "saas" || readIntent(input.prompt).site) {
      return {
        ok: false,
        reason: `INVALID_UNIVERSAL_IR: ${error instanceof Error ? error.message : "A leitura do contrato universal falhou."}`,
        stages: ["universal:ir"],
        contract,
      };
    }
    // Non-software legacy projects retain the existing recovery path.
  }

  if (ir && isBookingApplication(ir)) return compileUniversalBooking(ir, input, contract!);

  if (ir && isModularApplication(ir)) return compileUniversalModular(ir, input, contract!);
  if (ir && isScreensApplication(ir)) return compileUniversalScreens(ir, input, contract!);
  if (ir && isTabsApplication(ir)) return compileUniversalTabs(ir, input, contract!);
  if (ir && isChameleonApplication(ir)) return compileUniversalChameleon(ir, input, contract!);
  if (ir && isChameleonTabsApplication(ir)) return compileUniversalChameleonTabs(ir, input, contract!);
  if (ir && isMediaApplication(ir)) return compileUniversalMedia(ir, input, contract!);

  if (ir && isDeliveryApplication(ir)) return compileUniversalDelivery(ir, input, contract!);

  if (ir && isCommerceProject(ir)) return compileUniversalCommerce(ir, input, contract!);

  if (ir && isInstitutionalWebsite(ir)) return compileUniversalWebsite(ir, input, contract!);

  if (ir && isModularSoftware(ir)) {
    const universal = compileUniversalProject({ ir, prompt: input.prompt });
    const universalStages = ["universal:ir", "universal:compile", "universal:modular"];
    if (!universal.ok) return { ok: false, reason: `INVALID_UNIVERSAL_IR: ${universal.issues.slice(0, 8).join("; ")}`, stages: universalStages, contract };
    try {
      // The validated IR is the single source for both the SaaS document shell and its modular package.
      // Do not invoke runEngineV2 here: it reparses the prompt through the legacy SaaS compiler.
      const plan = semanticPlanFromUniversalIR(ir, input.prompt);
      const shell = compileSemanticApp({
        brand: ir.meta.brand,
        prompt: input.prompt,
        plan,
        cover: input.visuals?.hero ?? input.images?.find(Boolean) ?? null,
      });
      if (!shell || auditCompiledApp(shell, plan, input.prompt).length) {
        return { ok: false, reason: "INVALID_SAAS_DOCUMENT", stages: [...universalStages, "universal:semantic"], contract };
      }
      const files = compileSoftwarePackage(plan, input.prompt, ir.meta.brand);
      const html = injectModularPackage(shell, ir, plan, files, universal.project.tokens, universal.project.design);
      return { ok: true, html, stages: [...universalStages, "universal:semantic", "saas:compiled", "gate"], repaired: [], contract };
    } catch (error) {
      return { ok: false, reason: error instanceof Error ? error.message : "INVALID_SOFTWARE_CONTRACT", stages: universalStages, contract };
    }
  }

  const built = runEngineV2(input);
  return { ...built, stages: [contract ? "universal:contract" : "universal:no-contract", ...built.stages], contract };
}

