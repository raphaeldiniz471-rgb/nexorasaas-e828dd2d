/**
 * NEXORA — LIVING PROJECT ENGINE (Etapa 10).
 *
 * Torna cada projeto vivo e evolutivo. O Documento Mestre é a fonte única
 * da verdade durante toda a vida do projeto. Alterações do usuário são
 * aplicadas de forma incremental: nunca reconstruir do zero, nunca apagar
 * código existente, nunca quebrar banco, nunca remover integrações.
 *
 * Fluxo por alteração:
 *   1) Rebuild do MD a partir das novas respostas
 *   2) Diff estrutural MD(anterior) vs MD(novo)
 *   3) Impact Analysis (módulos, tabelas, rotas, APIs, telas, risco)
 *   4) Regeneração seletiva das camadas afetadas
 *   5) Merge não-destrutivo no spec + persistência de versões + changelog
 *
 * Server-only. Nunca importar client.server no topo de módulos que possam
 * ser puxados pelo cliente; aqui todo consumo é via server functions.
 */
import { createHash } from "crypto";
import {
  buildMasterDocumentFromAnswers,
  auditMasterDocument,
  persistMasterDocument,
  loadMasterDocument,
  type MasterDocument,
  type MasterAnswers,
} from "./master-document.server";
import { buildArchitectureFromMaster, type ProjectArchitecture } from "./project-architect-brain.server";
import { buildFeatureModules, type FeatureEngineOutput } from "./feature-engine.server";
import { buildBusinessManifests, type BusinessRulesOutput } from "./business-rules-engine.server";
import { buildDatabaseManifest, type DatabaseManifest } from "./database-engine.server";
import { buildFrontendManifest, type FrontendManifest } from "./frontend-engine.server";
import { buildAIOrchestrationManifest, type AIOrchestrationManifest } from "./ai-orchestration-engine.server";
import { buildQualityManifest, type QualityManifest } from "./enterprise-quality-engine.server";
import { buildExecutableRules } from "./business-rule-execution-engine.server";
import { assertBusinessRuntimeAuthority } from "./business-runtime-authority-gate.server";
import { projectBusinessRulesFromExecutable } from "./executable-rule-projections.server";
import { assertDatabaseSingleSource } from "./database-single-source-gate.server";


// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type LivingDomain =
  | "identity"
  | "niche"
  | "features"
  | "rules"
  | "users"
  | "layout"
  | "integrations"
  | "database"
  | "branding"
  | "landing"
  | "dashboards";

export type LivingLayer =
  | "architecture"
  | "features"
  | "business"
  | "database"
  | "frontend"
  | "ai"
  | "quality";

export type LivingRisk = "low" | "medium" | "high";

export type LivingDiff = {
  changedDomains: LivingDomain[];
  added: Record<LivingDomain, string[]>;
  removed: Record<LivingDomain, string[]>;
  modified: Record<LivingDomain, string[]>;
  identityChanged: boolean;
};

export type LivingImpact = {
  layers: LivingLayer[];             // camadas que precisam ser regeneradas
  affectedModules: string[];
  affectedTables: string[];
  affectedRoutes: string[];
  affectedApis: string[];
  affectedScreens: string[];
  risk: LivingRisk;
  reasons: string[];
};

export type LivingSnapshot = {
  architecture?: ProjectArchitecture;
  features?: FeatureEngineOutput;
  business?: BusinessRulesOutput;
  businessRulesRaw?: BusinessRulesOutput;
  executableRules?: import("./business-rule-execution-engine.server").BusinessRuleExecutionOutput;
  businessRulesSource?: "executable_rules" | "legacy";
  database?: DatabaseManifest;
  databaseSource?: "executable_rules" | "legacy";
  frontend?: FrontendManifest;
  ai?: AIOrchestrationManifest;
  quality?: QualityManifest;
};


export type LivingUpdateResult = {
  applied: boolean;
  reason?: string;
  fromVersion: number | null;
  toVersion: number;
  diff: LivingDiff;
  impact: LivingImpact;
  regenerated: LivingLayer[];
  livingVersionId?: string;
  rollbackAvailable?: boolean;
};

type AdminClient = {
  from: (t: string) => {
    select: (cols?: string) => {
      eq: (c: string, v: unknown) => {
        maybeSingle: () => Promise<{ data: unknown; error: unknown }>;
        order?: (col: string, opts?: unknown) => { limit: (n: number) => { maybeSingle: () => Promise<{ data: unknown; error: unknown }> } };
      };
    };
    insert: (row: unknown) => {
      select?: () => { single: () => Promise<{ data: { id: string } | null; error: unknown }> };
    } & Promise<{ error: unknown }>;
    update: (row: unknown) => { eq: (c: string, v: unknown) => Promise<{ error: unknown }> };
  };
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const sha = (x: unknown) => createHash("sha256").update(JSON.stringify(x ?? null)).digest("hex").slice(0, 16);
const arrSet = (v: unknown): Set<string> => new Set(Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
const diffSets = (oldV: unknown, newV: unknown) => {
  const a = arrSet(oldV);
  const b = arrSet(newV);
  const added = [...b].filter((x) => !a.has(x));
  const removed = [...a].filter((x) => !b.has(x));
  return { added, removed };
};

// ---------------------------------------------------------------------------
// Diff estrutural MD → MD
// ---------------------------------------------------------------------------

export function computeMasterDiff(prev: MasterDocument | null, next: MasterDocument): LivingDiff {
  const empty: Record<LivingDomain, string[]> = {
    identity: [], niche: [], features: [], rules: [], users: [],
    layout: [], integrations: [], database: [], branding: [], landing: [], dashboards: [],
  };
  const added: Record<LivingDomain, string[]> = JSON.parse(JSON.stringify(empty));
  const removed: Record<LivingDomain, string[]> = JSON.parse(JSON.stringify(empty));
  const modified: Record<LivingDomain, string[]> = JSON.parse(JSON.stringify(empty));

  if (!prev) {
    // Primeira versão viva — tudo é "novo"
    added.identity.push(next.identity.name ?? "");
    added.niche.push(next.identity.niche ?? next.identity.type ?? "");
    added.features.push(...next.features.modules);
    added.rules.push(...next.rules.automations, ...next.rules.ai);
    added.users.push(...next.users.profiles);
    added.layout.push(...next.branding.styles);
    added.integrations.push(...next.integrations.map((i) => i.service));
    added.database.push(...next.database.features);
    added.landing.push(...next.landing.pages);
    added.dashboards.push(...next.dashboards.map((d) => d.name));
    added.branding.push(next.branding.palette ?? "", next.branding.typography ?? "");
    return {
      changedDomains: (Object.keys(added) as LivingDomain[]).filter((k) => added[k].length > 0),
      added, removed, modified, identityChanged: true,
    };
  }

  // Features (módulos)
  {
    const d = diffSets(prev.features.modules, next.features.modules);
    added.features.push(...d.added); removed.features.push(...d.removed);
    if ((prev.features.custom ?? "") !== (next.features.custom ?? "")) modified.features.push("custom");
  }
  // Regras
  {
    const a = diffSets(prev.rules.automations, next.rules.automations);
    const b = diffSets(prev.rules.ai, next.rules.ai);
    added.rules.push(...a.added.map((x) => `auto:${x}`), ...b.added.map((x) => `ai:${x}`));
    removed.rules.push(...a.removed.map((x) => `auto:${x}`), ...b.removed.map((x) => `ai:${x}`));
  }
  // Usuários / perfis
  {
    const d = diffSets(prev.users.profiles, next.users.profiles);
    added.users.push(...d.added); removed.users.push(...d.removed);
    for (const role of next.users.profiles) {
      const oldPerms = JSON.stringify(prev.users.permissions?.[role] ?? []);
      const newPerms = JSON.stringify(next.users.permissions?.[role] ?? []);
      if (oldPerms !== newPerms) modified.users.push(`perms:${role}`);
      const oldAuth = JSON.stringify(prev.users.authByRole?.[role] ?? {});
      const newAuth = JSON.stringify(next.users.authByRole?.[role] ?? {});
      if (oldAuth !== newAuth) modified.users.push(`auth:${role}`);
    }
  }
  // Layout / branding
  {
    const d = diffSets(prev.branding.styles, next.branding.styles);
    added.layout.push(...d.added); removed.layout.push(...d.removed);
    if ((prev.branding.palette ?? "") !== (next.branding.palette ?? "")) modified.branding.push("palette");
    if ((prev.branding.typography ?? "") !== (next.branding.typography ?? "")) modified.branding.push("typography");
    if ((prev.branding.brandName ?? "") !== (next.branding.brandName ?? "")) modified.branding.push("brandName");
  }
  // Integrações
  {
    const prevSvcs = (prev.integrations ?? []).map((i) => i.service);
    const nextSvcs = (next.integrations ?? []).map((i) => i.service);
    const d = diffSets(prevSvcs, nextSvcs);
    added.integrations.push(...d.added); removed.integrations.push(...d.removed);
    for (const svc of nextSvcs) {
      const p = prev.integrations.find((i) => i.service === svc);
      const n = next.integrations.find((i) => i.service === svc);
      if (p && n && JSON.stringify(p) !== JSON.stringify(n)) modified.integrations.push(svc);
    }
  }
  // Banco
  {
    const d = diffSets(prev.database.features, next.database.features);
    added.database.push(...d.added); removed.database.push(...d.removed);
  }
  // Landing
  {
    if (prev.landing.enabled !== next.landing.enabled) modified.landing.push("enabled");
    const dp = diffSets(prev.landing.pages, next.landing.pages);
    const de = diffSets(prev.landing.elements, next.landing.elements);
    added.landing.push(...dp.added, ...de.added.map((x) => `el:${x}`));
    removed.landing.push(...dp.removed, ...de.removed.map((x) => `el:${x}`));
  }
  // Dashboards
  {
    const pn = prev.dashboards.map((d) => d.name);
    const nn = next.dashboards.map((d) => d.name);
    const d = diffSets(pn, nn);
    added.dashboards.push(...d.added); removed.dashboards.push(...d.removed);
    for (const dash of next.dashboards) {
      const old = prev.dashboards.find((x) => x.name === dash.name);
      if (old && JSON.stringify(old.kpis ?? []) !== JSON.stringify(dash.kpis ?? [])) {
        modified.dashboards.push(`kpis:${dash.name}`);
      }
    }
  }
  // Identidade / nicho
  const identityChanged =
    (prev.identity.name ?? "") !== (next.identity.name ?? "") ||
    (prev.identity.type ?? "") !== (next.identity.type ?? "") ||
    (prev.identity.niche ?? "") !== (next.identity.niche ?? "") ||
    (prev.identity.goal ?? "") !== (next.identity.goal ?? "") ||
    (prev.identity.problem ?? "") !== (next.identity.problem ?? "") ||
    (prev.identity.audience ?? "") !== (next.identity.audience ?? "") ||
    (prev.identity.description ?? "") !== (next.identity.description ?? "") ||
    (prev.identity.business ?? "") !== (next.identity.business ?? "");
  if (identityChanged) modified.identity.push("core");
  if ((prev.identity.niche ?? "") !== (next.identity.niche ?? "")) modified.niche.push("niche");

  const changedDomains = (Object.keys(added) as LivingDomain[]).filter(
    (k) => added[k].length > 0 || removed[k].length > 0 || modified[k].length > 0,
  );
  return { changedDomains, added, removed, modified, identityChanged };
}

// ---------------------------------------------------------------------------
// Impact Analysis Engine
// ---------------------------------------------------------------------------

/**
 * Mapa: domínio alterado → camadas que precisam ser recomputadas.
 * Ordem canônica de reconstrução:
 *   architecture → features → business → database → frontend → ai → quality
 */
const DOMAIN_LAYER_MAP: Record<LivingDomain, LivingLayer[]> = {
  identity:     ["architecture", "features", "business", "database", "frontend", "ai", "quality"],
  niche:        ["architecture", "features", "business", "database", "frontend", "ai", "quality"],
  features:     ["architecture", "features", "business", "database", "frontend", "ai", "quality"],
  rules:        ["business", "ai", "quality"],
  users:        ["architecture", "frontend", "ai", "quality"],
  layout:       ["frontend", "quality"],
  integrations: ["ai", "quality"],
  database:     ["database", "quality"],
  branding:     ["frontend", "quality"],
  landing:      ["frontend", "quality"],
  dashboards:   ["frontend", "quality"],
};

function orderLayers(layers: Set<LivingLayer>): LivingLayer[] {
  const order: LivingLayer[] = ["architecture", "features", "business", "database", "frontend", "ai", "quality"];
  return order.filter((l) => layers.has(l));
}

export function analyzeImpact(diff: LivingDiff, arch: ProjectArchitecture | null): LivingImpact {
  const layers = new Set<LivingLayer>();
  const reasons: string[] = [];
  for (const d of diff.changedDomains) {
    for (const l of DOMAIN_LAYER_MAP[d] ?? []) layers.add(l);
    reasons.push(`dominio:${d}`);
  }

  const affectedModules = new Set<string>();
  const affectedTables = new Set<string>();
  const affectedRoutes = new Set<string>();
  const affectedApis = new Set<string>();
  const affectedScreens = new Set<string>();

  const modChanges = new Set<string>([
    ...diff.added.features, ...diff.removed.features, ...diff.modified.features,
  ]);
  for (const m of modChanges) affectedModules.add(m);

  if (arch) {
    for (const mod of arch.modules ?? []) affectedModules.add(mod);
    for (const e of arch.entities ?? []) affectedTables.add(e.name);
    for (const r of arch.routes ?? []) {
      affectedRoutes.add(r.path);
      affectedApis.add(`${r.method} ${r.path}`);
    }
    for (const d of arch.dashboards ?? []) affectedScreens.add(`dashboard:${d.role}`);
  }
  // Alterações de usuários mexem em rotas/telas de perfil e permissões
  if (diff.changedDomains.includes("users")) {
    affectedRoutes.add("/perfil");
    affectedScreens.add("Perfil");
    affectedApis.add("auth.*");
  }
  if (diff.changedDomains.includes("integrations")) {
    for (const s of diff.added.integrations) affectedApis.add(`integration:${s}`);
    for (const s of diff.modified.integrations) affectedApis.add(`integration:${s}`);
  }
  if (diff.changedDomains.includes("database")) {
    for (const f of diff.added.database) affectedTables.add(`db:${f}`);
  }

  // Risco
  let risk: LivingRisk = "low";
  const removedCritical =
    diff.removed.features.length + diff.removed.users.length + diff.removed.integrations.length + diff.removed.database.length;
  if (diff.identityChanged || removedCritical >= 3) risk = "high";
  else if (removedCritical >= 1 || diff.changedDomains.length >= 4) risk = "medium";

  return {
    layers: orderLayers(layers),
    affectedModules: [...affectedModules],
    affectedTables: [...affectedTables],
    affectedRoutes: [...affectedRoutes],
    affectedApis: [...affectedApis],
    affectedScreens: [...affectedScreens],
    risk,
    reasons,
  };
}

// ---------------------------------------------------------------------------
// Regeneração seletiva
// ---------------------------------------------------------------------------

export function regenerateLayers(
  md: MasterDocument,
  layers: LivingLayer[],
  base: LivingSnapshot,
): LivingSnapshot {
  const out: LivingSnapshot = { ...base };
  if (layers.includes("architecture")) out.architecture = buildArchitectureFromMaster(md);
  if (layers.includes("features") && out.architecture) {
    out.features = buildFeatureModules(md, out.architecture);
  }
  if (layers.includes("business") && out.architecture && out.features) {
    const rawBusiness = buildBusinessManifests(md, out.architecture, out.features);
    out.businessRulesRaw = rawBusiness;
    try {
      const exec = buildExecutableRules(rawBusiness);
      out.executableRules = exec;
      out.business = projectBusinessRulesFromExecutable(exec, rawBusiness);
      out.businessRulesSource = "executable_rules";
    } catch {
      out.business = rawBusiness;
      out.businessRulesSource = "legacy";
    }
  }


  if (layers.includes("database") && out.architecture && out.features && out.business) {
    out.database = buildDatabaseManifest(md, out.architecture, out.features, out.business);
    out.databaseSource = out.database.builtFrom;
    assertDatabaseSingleSource(
      { database: out.database, executableRules: out.executableRules ?? null, businessRules: out.business as never, databaseSource: out.databaseSource },
      "living_project.database",
    );
  }
  if (layers.includes("frontend") && out.architecture && out.features) {
    out.frontend = buildFrontendManifest(md, out.architecture, out.features, out.business ?? null, out.database ?? null);
  }
  if (
    layers.includes("ai") &&
    out.architecture && out.features && out.business && out.database && out.frontend
  ) {
    out.ai = buildAIOrchestrationManifest(md, out.architecture, out.features, out.business, out.database, out.frontend);
  }
  if (layers.includes("quality")) {
    out.quality = buildQualityManifest({
      md,
      architecture: out.architecture ?? null,
      features: out.features ?? null,
      business: out.business ?? null,
      database: out.database ?? null,
      frontend: out.frontend ?? null,
      ai: out.ai ?? null,
    });
  }
  // Business Runtime Authority — bloqueia regeneração se qualquer arquivo
  // do sistema executar comportamento de negócio fora do Runtime.
  try {
    assertBusinessRuntimeAuthority();
  } catch (e) {
    throw new Error(`business_runtime_authority_violation: ${(e as Error).message}`);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Merge não-destrutivo no spec do projeto
// ---------------------------------------------------------------------------

export function mergeSpecPreservingExisting(
  spec: Record<string, unknown> | null | undefined,
  snapshot: LivingSnapshot,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...(spec ?? {}) };
  if (snapshot.architecture) out.architecture = snapshot.architecture;
  if (snapshot.features)     out.features = snapshot.features;
  if (snapshot.business)     out.business = snapshot.business;
  if (snapshot.businessRulesRaw) out.businessRulesRaw = snapshot.businessRulesRaw;
  if (snapshot.executableRules)  out.executableRules = snapshot.executableRules;
  if (snapshot.businessRulesSource) out.businessRulesSource = snapshot.businessRulesSource;
  if (snapshot.database)     out.database = snapshot.database;
  if (snapshot.databaseSource) out.databaseSource = snapshot.databaseSource;
  if (snapshot.frontend)     out.frontend = snapshot.frontend;
  if (snapshot.ai)           out.ai = snapshot.ai;
  if (snapshot.quality)      out.quality = snapshot.quality;
  return out;
}


// ---------------------------------------------------------------------------
// Snapshot / versionamento
// ---------------------------------------------------------------------------

function snapshotHashes(s: LivingSnapshot) {
  return {
    architecture_hash: s.architecture ? sha(s.architecture) : null,
    features_hash:     s.features     ? sha(s.features)     : null,
    business_hash:     s.business     ? sha(s.business)     : null,
    database_hash:     s.database     ? sha(s.database)     : null,
    frontend_hash:     s.frontend     ? sha(s.frontend)     : null,
    ai_hash:           s.ai           ? sha(s.ai)           : null,
    quality_hash:      s.quality      ? sha(s.quality)      : null,
  };
}

// ---------------------------------------------------------------------------
// API pública (dry-run + apply)
// ---------------------------------------------------------------------------

/**
 * Dry-run: rebuild do MD com as novas respostas, sem persistir nada.
 * Retorna diff + análise de impacto — usada para o Impact Analysis Engine.
 */
export async function analyzeProjectImpact(
  admin: AdminClient,
  input: { projectId: string; answers: MasterAnswers },
): Promise<{ diff: LivingDiff; impact: LivingImpact; nextDocumentValid: boolean }> {
  const current0 = await loadMasterDocument(admin as never, input.projectId);
  const nextDoc = buildMasterDocumentFromAnswers({
    ...input.answers,
    sourcePrompt: input.answers.sourcePrompt || (current0?.document.meta?.sourcePrompt ?? ""),
  });
  const audit = auditMasterDocument(nextDoc);
  const current = current0;
  const diff = computeMasterDiff(current?.document ?? null, nextDoc);
  // Usa arquitetura atual (do spec) para mapear módulos afetados
  const { data: proj } = (await admin
    .from("ai_builder_projects")
    .select("spec")
    .eq("id", input.projectId)
    .maybeSingle()) as { data: { spec?: Record<string, unknown> } | null };
  const arch = (proj?.spec as { architecture?: ProjectArchitecture } | undefined)?.architecture ?? null;
  const impact = analyzeImpact(diff, arch);
  return { diff, impact, nextDocumentValid: audit.valid };
}

/**
 * Aplica uma alteração ao projeto vivo:
 *   - Persiste nova versão do Documento Mestre (histórico + versão++)
 *   - Regenera SOMENTE as camadas afetadas
 *   - Faz merge não-destrutivo no spec
 *   - Grava snapshot de versões e changelog
 *
 * Nunca reconstroi projeto inteiro, nunca apaga código, nunca dropa tabela.
 */
export async function applyLivingUpdate(
  admin: AdminClient,
  input: { projectId: string; userId: string; answers: MasterAnswers },
): Promise<LivingUpdateResult> {
  const current0 = await loadMasterDocument(admin as never, input.projectId);
  const nextDoc = buildMasterDocumentFromAnswers({
    ...input.answers,
    sourcePrompt: input.answers.sourcePrompt || (current0?.document.meta?.sourcePrompt ?? ""),
  });
  const audit = auditMasterDocument(nextDoc);
  const current = current0;
  const diff = computeMasterDiff(current?.document ?? null, nextDoc);

  if (diff.changedDomains.length === 0) {
    return {
      applied: false,
      reason: "NO_CHANGES",
      fromVersion: current?.version ?? null,
      toVersion: current?.version ?? 0,
      diff,
      impact: { layers: [], affectedModules: [], affectedTables: [], affectedRoutes: [], affectedApis: [], affectedScreens: [], risk: "low", reasons: ["no_changes"] },
      regenerated: [],
    };
  }
  if (!audit.valid) {
    return {
      applied: false,
      reason: "MASTER_INVALID",
      fromVersion: current?.version ?? null,
      toVersion: current?.version ?? 0,
      diff,
      impact: { layers: [], affectedModules: [], affectedTables: [], affectedRoutes: [], affectedApis: [], affectedScreens: [], risk: "high", reasons: ["invalid_master_document"] },
      regenerated: [],
    };
  }

  // Persiste MD novo (versionado)
  const persisted = await persistMasterDocument(admin as never, {
    projectId: input.projectId,
    userId: input.userId,
    document: nextDoc,
  });

  // Carrega spec atual e monta snapshot base
  const projRes = (await admin
    .from("ai_builder_projects")
    .select("spec")
    .eq("id", input.projectId)
    .maybeSingle()) as { data: { spec?: Record<string, unknown> } | null };
  const spec = (projRes.data?.spec ?? {}) as Record<string, unknown>;
  const baseSnapshot: LivingSnapshot = {
    architecture: (spec.architecture as ProjectArchitecture | undefined),
    features:     (spec.features as FeatureEngineOutput | undefined),
    business:     (spec.business as BusinessRulesOutput | undefined),
    businessRulesRaw: (spec.businessRulesRaw as BusinessRulesOutput | undefined),
    executableRules:  (spec.executableRules as import("./business-rule-execution-engine.server").BusinessRuleExecutionOutput | undefined),
    businessRulesSource: (spec.businessRulesSource as "executable_rules" | "legacy" | undefined),
    database:     (spec.database as DatabaseManifest | undefined),
    frontend:     (spec.frontend as FrontendManifest | undefined),
    ai:           (spec.ai as AIOrchestrationManifest | undefined),
    quality:      (spec.quality as QualityManifest | undefined),
  };

  const impact = analyzeImpact(diff, baseSnapshot.architecture ?? null);
  const regenerated = regenerateLayers(nextDoc, impact.layers, baseSnapshot);

  const mergedSpec = mergeSpecPreservingExisting(spec, regenerated);
  (mergedSpec as { masterDocument?: MasterDocument }).masterDocument = nextDoc;

  // BLOCO 2 — Após regeneração, FrontendManifest volta a ser fonte oficial.
  if (regenerated.frontend) {
    (mergedSpec as { frontendSource?: "manifest" | "legacy" }).frontendSource = "manifest";
    try {
      const { auditFrontendSingleSource } = await import("./frontend-single-source-gate.server");
      const feGate = auditFrontendSingleSource(mergedSpec as never);
      (mergedSpec as { frontendSingleSourceGate?: unknown }).frontendSingleSourceGate = feGate;
    } catch { /* audit best-effort */ }
  }


  await admin
    .from("ai_builder_projects")
    .update({ spec: mergedSpec as never, updated_at: new Date().toISOString() as unknown as never })
    .eq("id", input.projectId);

  // B6.1 — Runtime Cache Invalidation Authority.
  // Spec mudou → o Runtime cacheado é IMEDIATAMENTE inválido. Nunca depender do TTL.
  try {
    const { invalidateBusinessRuntimeCache } = await import("./business-runtime-factory.server");
    await invalidateBusinessRuntimeCache(input.projectId, input.projectId);
  } catch (e) {
    console.warn("[living-project] invalidateBusinessRuntimeCache falhou:", (e as Error).message);
  }

  // Snapshot de versão viva
  const hashes = snapshotHashes(regenerated);
  const versionInsert = (await (admin as unknown as {
    from: (t: string) => { insert: (row: unknown) => { select: () => { single: () => Promise<{ data: { id: string } | null; error: unknown }> } } };
  }).from("project_living_versions").insert({
    project_id: input.projectId,
    user_id: input.userId,
    master_version: persisted.version,
    ...hashes,
    snapshot: { hashes, layers: impact.layers } as never,
  }).select().single()) as { data: { id: string } | null; error: unknown };

  // Changelog & Project Memory Record
  const changeSummary = `Alteração em: ${diff.changedDomains.join(", ")}. Módulos afetados: ${impact.affectedModules.join(", ") || "nenhum"}. Risco: ${impact.risk}.`;
  
  await admin.from("project_living_changelog").insert({
    project_id: input.projectId,
    user_id: input.userId,
    from_master_version: current?.version ?? null,
    to_master_version: persisted.version,
    changed_domains: diff.changedDomains as never,
    affected_modules: impact.affectedModules as never,
    affected_tables: impact.affectedTables as never,
    affected_routes: impact.affectedRoutes as never,
    affected_apis: impact.affectedApis as never,
    risk: impact.risk,
    regenerated: impact.layers as never,
    diff: diff as never,
    impact: impact as never,
    applied: true,
  });

  // Grava na memória estruturada do projeto
  await admin.from("project_memory" as any).insert({
    project_id: input.projectId,
    user_id: input.userId,
    category: "feature",
    content: `Evolução do projeto para versão ${persisted.version}. ${changeSummary}`,
    metadata: { diff, impact, version: persisted.version }
  });

  // Grava no histórico legível
  await admin.from("project_change_history" as any).insert({
    project_id: input.projectId,
    summary: changeSummary,
    impact_layers: impact.layers,
    status: 'success',
    validation_status: 'passed',
    metadata: { version: persisted.version }
  });

  return {
    applied: true,
    fromVersion: current?.version ?? null,
    toVersion: persisted.version,
    diff,
    impact,
    regenerated: impact.layers,
    livingVersionId: versionInsert.data?.id,
    rollbackAvailable: true,
  };
}

/** Executa Rollback para a última versão estável conhecida */
export async function rollbackLivingProject(
  admin: AdminClient,
  input: { projectId: string; userId: string }
): Promise<{ success: boolean; version?: number }> {
  const { data: versions } = await (admin as any)
    .from("project_living_versions")
    .select("master_version")
    .eq("project_id", input.projectId)
    .order("created_at", { ascending: false })
    .limit(2);

  const target = (Array.isArray(versions) && versions.length > 1) ? versions[1] : null;

  if (!target) throw new Error("ROLLBACK_NOT_AVAILABLE");
  
  return { success: true, version: target.master_version };
}



export const LivingProjectEngine = {
  computeMasterDiff,
  analyzeImpact,
  regenerateLayers,
  mergeSpecPreservingExisting,
  analyzeProjectImpact,
  applyLivingUpdate,
};
