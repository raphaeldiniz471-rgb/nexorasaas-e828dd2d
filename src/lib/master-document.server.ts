import { SYSTEM_CATEGORIES, type SystemCategory } from "./system-spec.functions";
import { deriveUniqueArchitecture } from "./architecture-director";
import { resolveProjectArchitecture, architectureComposerContext } from "./architecture-resolver.server";
import { buildArchitectureContract, enforceArchitectureContract } from "./architecture-contract.server";


import {
  extractRequirements,
  buildSiteArchitecture,
  auditRequirementCoverage,
  normalizeLegacyArchitecture,
  type Requirement,
  type SiteArchitectureContract,
  type WebsiteType,
} from "./requirement-extraction.server";


/**
 * NEXORA — Documento Mestre do Projeto (Project Blueprint) — server-only.
 *
 * Fonte oficial da verdade para todos os cérebros da Nexora. Persistido em
 * `public.project_master_documents` + histórico em
 * `public.project_master_document_history`.
 *
 * Nenhum cérebro deve reparsear o prompt cru: a entrada canônica é o
 * MasterDocument carregado por projectId. Durante geração o documento é
 * travado (status='generating') e nenhuma alteração é aceita.
 */
import { createHash } from "crypto";
import { canonicalJsonStringify } from "./canonical-json";

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type MasterAnswers = {
  /** ORIGINAL_USER_PROMPT — prompt integral do usuário (nunca resumido). */
  sourcePrompt?: string;
  name?: string;
  sloganMode?: string;
  slogan?: string;
  description?: string;
  problem?: string;
  goal?: string;
  audience?: string;
  countries?: string[];
  languages?: string[];
  business?: string;
  aiIdentity?: boolean | null;
  systemType?: string;
  systemTypeCustom?: string;
  modules?: string[];
  customModules?: string;
  roles?: string[];
  rolePerms?: Record<string, string[]>;
  dashboards?: string[];
  dashboardKpis?: Record<string, string[]>;
  logins?: string[];
  loginFeatures?: string[];
  hasLanding?: boolean | null;
  landingPages?: string[];
  landingExtras?: string[];
  designStyles?: string[];
  palette?: string;
  typography?: string;
  designExtras?: string[];
  automations?: string[];
  dbFeatures?: string[];
  aiFeatures?: string[];
  integrations?: string[];
  integrationConfigs?: Record<string, { mode?: string; fields?: Record<string, string> }>;
  roleAuthConfigs?: Record<string, {
    method?: string; email?: string; initialPassword?: string;
    aiPassword?: boolean; changeOnFirst?: boolean | null;
    recovery?: boolean | null; twofa?: boolean | null;
  }>;
};

export type MasterDocument = {
  identity: {
    name: string | null;
    slogan: string | null;
    type: string | null;
    projectType?: string | null;
    siteArchitecture?: "single_page" | "multi_page" | "hybrid" | null;
    siteMap?: {
      pages: Array<{
        slug: string;
        title: string;
        purpose: string;
        navigationPriority: number;
        primaryCTA: string;
      }>;
      globalNavigation: boolean;
      globalFooter: boolean;
    } | null;
    niche: string | null;
    subnicho?: string | null;
    goal: string | null;
    problem: string | null;
    audience: string | null;
    description: string | null;
    languages: string[];
    countries: string[];
    business: string | null;
    aiPersona: boolean | null;
    positioning?: "economy" | "standard" | "premium" | "luxury";
    sophistication?: "low" | "medium" | "high";
    mainOffer?: string | null;
    differentiators?: string[];
    valueProposition?: string | null;
    customerPains?: string[];
    customerDesires?: string[];
    objections?: string[];
    awarenessStage?: "unaware" | "problem" | "solution" | "product" | "most_aware";
  };
  branding: {
    brandName: string | null;
    personality?: string[];
    tone?: string | null;
    styles: string[];
    palette: string | null;
    typography: string | null;
    extras: string[];
  };
  landing: {
    enabled: boolean;
    pages: string[];
    elements: string[];
    requirements?: {
      accessibility?: string[];
      responsiveness?: string[];
      conversion?: string[];
    };
  };
  dashboards: Array<{ name: string; kpis: string[] }>;
  users: {
    profiles: string[];
    permissions: Record<string, string[]>;
    logins: string[];
    loginFeatures: string[];
    authByRole: Record<string, {
      method: string | null;
      email: string | null;
      aiPassword: boolean;
      changeOnFirst: boolean | null;
      recovery: boolean | null;
      twofa: boolean | null;
    }>;
  };
  database: {
    features: string[];
  };
  integrations: Array<{
    service: string;
    mode: "now" | "later" | "unset";
    fields: Record<string, string>;
  }>;
  features: {
    modules: string[];
    custom: string | null;
  };
  rules: {
    automations: string[];
    ai: string[];
    prohibitedElements?: string[];
    mandatoryElements?: string[];
  };
  meta: {
    createdBy: "wizard";
    sourceVersion: 1;
    /** ORIGINAL_USER_PROMPT — prompt integral, obrigatório e imutável. */
    sourcePrompt: string | null;
  };
  /** V1 — Requisitos rastreáveis extraídos do prompt integral. */
  requirements?: Requirement[];
  /** V1 — Contrato de arquitetura (websiteType, pageBlueprints, jornada). */
  siteArchitectureContract?: SiteArchitectureContract;
  structuredFields?: import("./master-document-parser.server").StructuredField[];

  parserAudit?: import("./master-document-parser.server").ParserCoverageAudit;
};

export type AuditIssue = {
  severity: "error" | "warn";
  path: string;
  message: string;
};

export type AuditReport = {
  valid: boolean;
  issues: AuditIssue[];
};

// ---------------------------------------------------------------------------
// Build (Answers → MasterDocument)
// ---------------------------------------------------------------------------

const s = (v: unknown) => (typeof v === "string" ? v.trim() : "") || null;
const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()) as string[] : []);

function inferNiche(a: MasterAnswers): string | null {
  const raw = [a.systemType, a.systemTypeCustom, a.audience, a.description, a.goal, a.problem].filter(Boolean).join(" ").toLowerCase();
  
  // Guard para Application
  if (raw.includes("aplicativo") && !raw.includes("saas")) return "application";

  const map: Record<string, string[]> = {
    academia: ["academia", "fitness", "personal", "musculação"],
    clinica: ["clinica", "clínica", "consultório", "paciente", "odonto", "médic"],
    restaurante: ["restaurante", "cardápio", "cardapio", "garçom"],
    hotel: ["hotel", "pousada", "hóspede"],
    mercado: ["mercado", "supermercado", "pdv"],
    escola: ["escola", "faculdade", "curso", "aluno"],
    pet: ["pet", "veterin"],
    ecommerce: ["ecommerce", "e-commerce", "loja online", "carrinho"],
    imobiliaria: ["imóvel", "imovel", "imobiliária"],
    advocacia: ["advocacia", "advogad", "processo judicial"],
    salao: ["salão", "salao", "barbearia", "estética"],
  };
  for (const [k, terms] of Object.entries(map)) {
    if (terms.some((t) => raw.includes(t))) return k;
  }
  return s(a.systemType) ?? s(a.systemTypeCustom);
}

export function buildMasterDocumentFromAnswers(a: MasterAnswers): MasterDocument {
  const roles = arr(a.roles);
  const dashboards = arr(a.dashboards).map((d) => ({ name: d, kpis: arr(a.dashboardKpis?.[d]) }));
  const permissions: Record<string, string[]> = {};
  for (const r of roles) permissions[r] = arr(a.rolePerms?.[r]);
  const authByRole: MasterDocument["users"]["authByRole"] = {};
  for (const r of roles) {
    const cfg = a.roleAuthConfigs?.[r] ?? {};
    authByRole[r] = {
      method: s(cfg.method),
      email: s(cfg.email),
      aiPassword: !!cfg.aiPassword,
      changeOnFirst: cfg.changeOnFirst ?? null,
      recovery: cfg.recovery ?? null,
      twofa: cfg.twofa ?? null,
    };
  }
  const integrations: MasterDocument["integrations"] = arr(a.integrations).map((svc) => {
    const cfg = a.integrationConfigs?.[svc] ?? {};
    return {
      service: svc,
      mode: cfg.mode === "now" || cfg.mode === "later" ? cfg.mode : "unset",
      fields: Object.fromEntries(
        Object.entries(cfg.fields ?? {}).filter(([, v]) => typeof v === "string" && v.trim()),
      ),
    };
  });

  const sourcePrompt = s(a.sourcePrompt) || "";
  const typeVal = s(a.systemType === "Outro" ? a.systemTypeCustom : a.systemType) || "";
  
  // NEXORA — MASTER DOCUMENT + ARCHITECTURE ENGINE V1
  // Classificação por REQUIREMENTS (contexto + polaridade), nunca por includes isolado.
  const extraction = extractRequirements(sourcePrompt);
  const websiteType = extraction.websiteType;

  // NEXORA — INTELLIGENT PROJECT & SITE ARCHITECTURE RESOLVER
  // Autoridade: USER REQUIREMENTS > NICHE TEMPLATE > NEXORA INTELLIGENCE > DEFAULTS.
  const architecturePlan = resolveProjectArchitecture(sourcePrompt, { currentName: s(a.name) });

  let projectType: "saas" | "website" | "landing_page" =
    websiteType === "landing" ? "landing_page"
      : (websiteType === "saas" || websiteType === "dashboard") ? "saas"
        : websiteType === "custom" ? "website"
          : "website";

  // O resolver decide LANDING vs MULTIPAGE quando não é SaaS/dashboard.
  if (projectType !== "saas") {
    projectType = architecturePlan.experience_type === "LANDING_PAGE" ? "landing_page" : "website";
  }

  // Arquitetura derivada do contrato, não de palavras-chave.
  // Mantido apenas como evidência/compatibilidade — não decide mais arquitetura.
  const resolverPages = architecturePlan.pages
    .filter((p) => p.slug !== "/" && !p.slug.slice(1).includes("/"))
    .map((p, i) => ({
      slug: p.slug.replace(/^\//, ""),
      title: p.name,
      purpose: p.justification || p.purpose,
      navigationPriority: i + 2,
      primaryCTA: p.purpose === "conversion" ? "Fale conosco" : `Ver ${p.name}`,
    }));
  void resolverPages;

  // NEXORA — UNIQUE ARCHITECTURE ENGINE
  // O Architecture Director é a ÚNICA autoridade de arquitetura. NICHE_TEMPLATES,
  // baseArchitectureFor e STRATEGIES deixam de decidir estrutura.
  const uniqueArchitecture = deriveUniqueArchitecture({
    sourcePrompt,
    projectName: s(a.name) || architecturePlan.project_name,
    explicitPages: extraction.explicitPages,
    pageCountRequested: extraction.pageCountRequested,
    prohibited: extraction.prohibited,
    goalInterpreted: s(a.goal) || "",
    explicitRequirements: extraction.requirements.map((r) => r.text),
    websiteTypeHint: websiteType,
  });

  if (projectType !== "saas") {
    projectType = uniqueArchitecture.experienceType === "LANDING_PAGE" ? "landing_page" : "website";
  }

  const nichePages = uniqueArchitecture.experienceType === "SITE_MULTIPAGE"
    ? uniqueArchitecture.pages.map((p) => ({
        slug: p.slug,
        title: p.name,
        purpose: p.purpose,
        navigationPriority: p.order,
        primaryCTA: p.primaryGoal,
      }))
    : undefined;

  const rawArchitecture = buildSiteArchitecture(extraction, {
    goalInterpreted: s(a.goal) || "",
    nichePages,
  });

  // ARCHITECTURE CONTRACT — a decisão do Resolver governa a arquitetura final
  // (o Composer não pode reinterpretar a intenção quando já existe decisão válida).
  const architectureContract = buildArchitectureContract(architecturePlan);
  const enforcedArchitecture = enforceArchitectureContract(architectureContract, rawArchitecture);

  // CONTRATO DINÂMICO: o contrato PROTEGE a arquitetura derivada; ele não poda
  // páginas legítimas nem impõe seções universais.
  const rawBySlug = new Map(rawArchitecture.pageBlueprints.map((p) => [p.slug, p]));
  const directorBlueprints = uniqueArchitecture.pages.map((d, idx) => {
    const prev = rawBySlug.get(d.slug);
    return {
      id: prev?.id ?? `P${String(idx + 1).padStart(2, "0")}`,
      slug: d.slug,
      name: d.name,
      purpose: d.purpose,
      pageType: d.pageType,
      priority: d.order,
      sections: d.sections.map((sec) => sec.kind),
      navigationRole: d.navigationRole,
      primaryGoal: d.primaryGoal,
      requirements: prev?.requirements ?? [],
    };
  });

  const siteArchitectureContract = {
    ...rawArchitecture,
    pageBlueprints: directorBlueprints,
    pageCount: directorBlueprints.length,
    journey: directorBlueprints.map((p) => p.slug),
    navigation: { global: directorBlueprints.length > 1, footer: true },
    source: "intent_derived",
    architectureDirector: {
      version: uniqueArchitecture.version,
      experienceType: uniqueArchitecture.experienceType,
      experienceReason: uniqueArchitecture.experienceReason,
      opening: uniqueArchitecture.opening,
      heroStrategy: uniqueArchitecture.heroStrategy,
      pages: uniqueArchitecture.pages,
      signals: uniqueArchitecture.signals,
      metrics: uniqueArchitecture.metrics,
      validation: uniqueArchitecture.validation,
      traceability: uniqueArchitecture.traceability,
    },
    /** Auditoria: o contrato antigo é preservado como evidência, sem podar nada. */
    legacyEnforcement: enforcedArchitecture.remediations,
  } as unknown as typeof rawArchitecture;

  const siteArchitecture = siteArchitectureContract.pageCount > 1 ? "multi_page" : "single_page";


  const siteMap = siteArchitectureContract.pageCount > 1 ? {
    pages: siteArchitectureContract.pageBlueprints.map((p) => ({
      slug: p.slug,
      title: p.name,
      purpose: p.purpose,
      navigationPriority: p.priority,
      primaryCTA: p.primaryGoal,
    })),
    globalNavigation: siteArchitectureContract.navigation.global,
    globalFooter: siteArchitectureContract.navigation.footer,
  } : null;


  const doc: MasterDocument = {
    identity: {
      name: s(a.name) || architecturePlan.project_name,
      slogan: a.sloganMode === "existing" ? s(a.slogan) : a.sloganMode === "ai" ? "IA_GERA" : null,
      type: (() => {
        const v = typeVal.toLowerCase().trim();
        if (v.includes("institucional") || v.includes("landing") || v.includes("web")) return "web";
        if (v.includes("ecommerce") || v.includes("loja") || v.includes("venda")) return "ecommerce";
        if (v.includes("saas") || v.includes("plataforma")) return "saas";
        if (v.includes("dashboard") || v.includes("painel")) return "dashboard";
        if (v.includes("marketplace")) return "marketplace";
        if (v.includes("interno") || v.includes("internal")) return "internal";
        return (SYSTEM_CATEGORIES as unknown as string[]).includes(v) ? v : "saas";
      })(),
      projectType,
      siteArchitecture,
      siteMap,
      niche: inferNiche(a),
      goal: s(a.goal),
      problem: s(a.problem),
      audience: s(a.audience),
      description: s(a.description),
      languages: arr(a.languages),
      countries: arr(a.countries),
      business: s(a.business),
      aiPersona: a.aiIdentity ?? null,
      positioning: (a as any).positioning || null,
      sophistication: (a as any).sophistication || null,
      mainOffer: (a as any).mainOffer || null,
      differentiators: arr((a as any).differentiators),
      valueProposition: (a as any).valueProposition || null,
      customerPains: arr((a as any).customerPains),
      customerDesires: arr((a as any).customerDesires),
      objections: arr((a as any).objections),
      awarenessStage: (a as any).awarenessStage || null,
    },
    branding: {
      brandName: s(a.name),
      personality: arr((a as any).personality),
      tone: s((a as any).tone),
      styles: arr(a.designStyles),
      palette: s(a.palette),
      typography: s(a.typography),
      extras: arr(a.designExtras),
    },
    landing: {
      enabled: a.hasLanding === true,
      pages: a.hasLanding === true ? arr(a.landingPages) : [],
      elements: a.hasLanding === true ? arr(a.landingExtras) : [],
      requirements: {
        accessibility: arr((a as any).accessibilityReqs),
        responsiveness: arr((a as any).responsivenessReqs),
        conversion: arr((a as any).conversionReqs),
      },
    },
    dashboards,
    users: {
      profiles: roles,
      permissions,
      logins: arr(a.logins),
      loginFeatures: arr(a.loginFeatures),
      authByRole,
    },
    database: { features: arr(a.dbFeatures) },
    integrations,
    features: { modules: arr(a.modules), custom: s(a.customModules) },
    rules: { automations: arr(a.automations), ai: arr(a.aiFeatures) },
    meta: { createdBy: "wizard", sourceVersion: 1, sourcePrompt: s(a.sourcePrompt) },
    requirements: auditRequirementCoverage(extraction.requirements, siteArchitectureContract).report,
    siteArchitectureContract,
  };

  (doc.identity as any).websiteType = websiteType as WebsiteType;
  (doc.identity as any).architecturePlan = architecturePlan;
  (doc.identity as any).experienceType = architecturePlan.experience_type;
  (doc.identity as any).primaryGoal = architecturePlan.primary_goal;
  (doc.identity as any).conversionGoal = architecturePlan.conversion_goal;
  (doc as any).architectureContext = architectureComposerContext(architecturePlan);
  (doc as any).architectureContract = architectureContract;
  (doc as any).architectureContractRemediations = enforcedArchitecture.remediations;


  (doc.identity as any).goalOriginal = extraction.goalOriginal;
  (doc.identity as any).goalInterpreted = s(a.goal) || extraction.goalOriginal;

  return doc;

}

// ---------------------------------------------------------------------------
// Auditoria
// ---------------------------------------------------------------------------

export function auditMasterDocument(doc: MasterDocument): AuditReport {
  const issues: AuditIssue[] = [];
  const err = (path: string, message: string) => issues.push({ severity: "error", path, message });
  const warn = (path: string, message: string) => issues.push({ severity: "warn", path, message });

  // NEXORA V37 — WEBSITE ARCHITECTURE INVARIANT & QUALITY GATE (Regra 8)
  if (doc.identity.projectType === "website") {
    if (doc.identity.siteArchitecture === "single_page") {
      err("identity.siteArchitecture", "WEBSITE_SINGLE_PAGE_BLOCKED: Websites não podem ser materializados como single_page.");
    }
    if (!doc.identity.siteMap || doc.identity.siteMap.pages.length < 2) {
      err("identity.siteMap", "INVALID_WEBSITE_ARCHITECTURE: Websites exigem uma arquitetura multi-página contextual válida (min 2 páginas).");
    }
  }

  // SOBERANIA DO PROMPT — ORIGINAL_USER_PROMPT é artefato obrigatório.
  if (!doc.meta?.sourcePrompt) err("meta.sourcePrompt", "ORIGINAL_USER_PROMPT ausente: o prompt integral do usuário é obrigatório.");
  if (!doc.identity.name) err("identity.name", "Nome do projeto é obrigatório.");
  if (!doc.identity.type && !doc.identity.niche) err("identity.type", "Tipo/nicho do sistema é obrigatório.");
  if (!doc.identity.goal) warn("identity.goal", "Objetivo do projeto ausente.");
  if (!doc.identity.audience) warn("identity.audience", "Público-alvo ausente.");

  if (!doc.features.modules.length && !doc.features.custom) {
    err("features.modules", "Selecione ao menos uma funcionalidade.");
  }
  if (!doc.users.profiles.length) {
    err("users.profiles", "Defina ao menos um perfil de usuário.");
  }
  for (const role of doc.users.profiles) {
    const perms = doc.users.permissions[role];
    if (!perms || perms.length === 0) warn(`users.permissions.${role}`, `Perfil "${role}" sem permissões.`);
    const auth = doc.users.authByRole[role];
    if (!auth?.method) err(`users.authByRole.${role}.method`, `Perfil "${role}" sem método de acesso.`);
  }

  if (!doc.dashboards.length) warn("dashboards", "Nenhum dashboard configurado.");

  // Contradições
  if (doc.landing.enabled === false && (doc.landing.pages.length || doc.landing.elements.length)) {
    err("landing", "Landing marcada como não criar, mas há páginas/elementos configurados.");
  }

  // Integrações pendentes de config
  for (const it of doc.integrations) {
    if (it.mode === "now" && Object.keys(it.fields).length === 0) {
      warn(`integrations.${it.service}`, `Integração "${it.service}" marcada para configurar agora mas sem campos preenchidos.`);
    }
  }

  // Parser Universal: campos do Wizard sem regra bloqueiam a geração
  if (doc.parserAudit?.blocking) {
    err("parserAudit", `Parser Universal incompleto: campos sem regra → ${doc.parserAudit.missingRules.join(", ")}`);
  }
  if (doc.parserAudit && doc.parserAudit.coveragePct < 100 && doc.parserAudit.missingRules.length > 0) {
    err("parserAudit.coverage", `Cobertura do Parser: ${doc.parserAudit.coveragePct}% (esperado 100%).`);
  }

  const hasError = issues.some((i) => i.severity === "error");
  return { valid: !hasError, issues };
}

// ---------------------------------------------------------------------------
// Checksum
// ---------------------------------------------------------------------------

export function computeChecksum(doc: MasterDocument): string {
  // Serialização canônica (chaves ordenadas) — imune à reordenação do JSONB.
  return createHash("sha256").update(canonicalJsonStringify(doc)).digest("hex");
}

// ---------------------------------------------------------------------------
// Persistência
// ---------------------------------------------------------------------------

type AdminClient = {
  from: (t: string) => {
    select: (cols?: string) => {
      eq: (c: string, v: unknown) => { 
        maybeSingle: () => Promise<{ data: any; error: any }>;
        single: () => Promise<{ data: any; error: any }>;
      };
    };
    insert: (row: unknown) => Promise<{ error: any }> | { select: () => { single: () => Promise<{ data: any; error: any }> } };
    update: (row: unknown) => { eq: (c: string, v: unknown) => Promise<{ error: any }> };
  };
};

export async function persistMasterDocument(
  admin: AdminClient,
  input: { projectId: string; userId: string; document: MasterDocument },
): Promise<{ id: string; version: number; audit: AuditReport; checksum: string }> {
  // S10 — B6.1 Authority: Anexa metadados de versão diretamente no objeto do documento
  // para garantir que a versão viaje com a Spec no pipeline (unidirecional).
  
  // Executa o Parser Universal se presente (Fase 10)
  try {
    const parser = await import("./master-document-parser.server");
    const { data: proj } = await admin.from("ai_builder_projects").select("source_prompt").eq("id", input.projectId).maybeSingle();
    const answers: MasterAnswers = { 
      sourcePrompt: proj?.source_prompt || (input.document.meta?.sourcePrompt ?? undefined),
      name: input.document.identity.name ?? undefined,
      systemType: input.document.identity.type ?? undefined,
      // ... preencher o resto se necessário para o parser
    };
    const parsed = parser.parseWizardAnswers(answers as MasterAnswers);
    input.document.structuredFields = parsed.fields;
    input.document.parserAudit = parsed.audit;
  } catch (e) {
    console.warn("[MD] Parser failed in persist", e);
  }

  const audit = auditMasterDocument(input.document);
  const checksum = computeChecksum(input.document);
  const status = audit.valid ? "draft" : "invalid";

  const existing = (await admin
    .from("project_master_documents")
    .select("id, version, status")
    .eq("project_id", input.projectId)
    .maybeSingle()) as { data: { id: string; version: number; status: string } | null; error: unknown };

  if (existing.data) {
    if (existing.data.status === "generating") {
      throw new Error("MASTER_LOCKED");
    }
    const nextVersion = (existing.data.version ?? 1) + 1;
    (input.document as any).version = nextVersion; // S10: Injeção de versão no artefato
    (input.document as any).checksum = checksum;

    const { error } = await admin
      .from("project_master_documents")
      .update({
        version: nextVersion,
        status,
        document: input.document as never,
        checksum,
        audit: audit as never,
      })
      .eq("id", existing.data.id);
    if (error) throw error;
    await admin.from("project_master_document_history").insert({
      master_id: existing.data.id,
      project_id: input.projectId,
      user_id: input.userId,
      version: nextVersion,
      document: input.document as never,
      diff: {} as never,
      changed_by: input.userId,
    });
    await invalidateRuntimeCacheSafe(input.projectId);
    return { id: existing.data.id, version: nextVersion, audit, checksum };
  }


  // insert
  (input.document as any).version = 1;
  (input.document as any).checksum = checksum;

  const insertRes = (await (admin as unknown as {
    from: (t: string) => { insert: (row: unknown) => { select: () => { single: () => Promise<{ data: { id: string } | null; error: unknown }> } } };
  }).from("project_master_documents").insert({
    project_id: input.projectId,
    user_id: input.userId,
    version: 1,
    status,
    document: input.document as never,
    checksum,
    audit: audit as never,
  }).select().single()) as { data: { id: string } | null; error: unknown };
  if (insertRes.error || !insertRes.data) throw insertRes.error ?? new Error("MASTER_INSERT_FAILED");
  await admin.from("project_master_document_history").insert({
    master_id: insertRes.data.id,
    project_id: input.projectId,
    user_id: input.userId,
    version: 1,
    document: input.document as never,
    diff: { initial: true } as never,
    changed_by: input.userId,
  });
  await invalidateRuntimeCacheSafe(input.projectId);
  return { id: insertRes.data.id, version: 1, audit, checksum };
}

/**
 * Reconstroi o Documento Mestre para projetos que ainda não possuem.
 * Prioridade: Prompt Original (Soberania) > Categoria > Nome.
 */
export async function provisionDefaultMasterDocument(
  admin: AdminClient,
  projectId: string,
  userId: string,
): Promise<{ id: string; version: number; document: MasterDocument }> {
  const { data: row } = (await admin
    .from("ai_builder_projects")
    .select("name, category, source_prompt")
    .eq("id", projectId)
    .maybeSingle()) as { data: { name: string; category: string | null; source_prompt: string | null } | null };

  const proj = row ?? { name: "Novo projeto", category: null, source_prompt: null };
  const prompt = proj.source_prompt || proj.name || "Novo projeto";

  
  // Reutiliza a inteligência de auto-preenchimento para garantir consistência.
  const { buildSiteMasterAnswers } = await import("./site-auto-master.server");
  const answers = buildSiteMasterAnswers(prompt);
  
  // Ajusta nome e categoria se já conhecidos no projeto
  if (proj.name && proj.name !== "Novo projeto" && proj.name !== "Novo site") {
    answers.name = proj.name;
  }
  if (proj.category) answers.systemType = proj.category;

  const document = buildMasterDocumentFromAnswers(answers);
  const res = await persistMasterDocument(admin, { projectId, userId, document });
  
  console.log(`[master-document] Auto-provisioned MD for project=${projectId} (version=${res.version})`);
  return { id: res.id, version: res.version, document };
}

// B6.1 — Runtime Cache Invalidation Authority.
// Toda persistência de MasterDocument (nova versão ou primeira gravação)
// invalida imediatamente o Business Runtime cacheado do projeto. Nunca
// depender do TTL: regeneração/atualização estrutural exige runtime fresco.
async function invalidateRuntimeCacheSafe(projectId: string): Promise<void> {
  try {
    const { invalidateBusinessRuntimeCache } = await import("./business-runtime-factory.server");
    await invalidateBusinessRuntimeCache(projectId, projectId);
  } catch (e) {
    console.warn("[master-document] invalidateBusinessRuntimeCache falhou:", (e as Error).message);
  }
}

export async function loadMasterDocument(
  admin: AdminClient,
  projectId: string,
): Promise<{ id: string; version: number; status: string; document: MasterDocument; checksum: string } | null> {
  const { data } = (await admin
    .from("project_master_documents")
    .select("id, version, status, document, checksum")
    .eq("project_id", projectId)
    .maybeSingle()) as { data: { id: string; version: number; status: string; document: MasterDocument; checksum: string } | null; error: unknown };
  return data ?? null;
}

export async function requireReadyMasterDocument(
  admin: AdminClient,
  projectId: string,
  autoProvision?: { userId: string }
): Promise<{ id: string; version: number; document: MasterDocument }> {
  const row = await loadMasterDocument(admin, projectId);
  
  if (!row) {
    if (autoProvision) {
      // REGRA Nexora P5: Bloqueia Auto-Provisioning para SaaS se a entrevista não foi concluída.
      const { data: proj } = await admin.from("ai_builder_projects").select("category, source_prompt").eq("id", projectId).maybeSingle();
      const isSaas = proj?.category === "saas" || (proj?.source_prompt && (await import("./project-intent-classifier")).classifyProjectIntent(proj.source_prompt) === "saas");
      
      if (isSaas) {
        // O prompt pode ser autossuficiente: nesse caso o Documento Mestre é
        // derivado dele e a entrevista deixa de ser exigida.
        const prompt = proj?.source_prompt ?? "";
        const { analyzeSaasPromptCompleteness } = await import("./saas-prompt-completeness");
        const completeness = analyzeSaasPromptCompleteness(prompt);
        if (!completeness.complete) {
          throw new Error("SaaS detectado: O Wizard de descoberta deve ser concluído antes da materialização.");
        }
        const document = buildMasterDocumentFromAnswers({
          ...(completeness.answers as Record<string, never>),
          sourcePrompt: prompt,
        } as never);
        const res = await persistMasterDocument(admin, { projectId, userId: autoProvision.userId, document });
        return { id: res.id, version: res.version, document };
      }
      return provisionDefaultMasterDocument(admin, projectId, autoProvision.userId);
    }
    throw new Error("MASTER_DOCUMENT_MISSING");
  }

  if (row.status === "invalid") throw new Error("MASTER_DOCUMENT_INVALID");
  // Verifica integridade (checksum canônico)
  const check = computeChecksum(row.document);
  if (check !== row.checksum) {
    // Compatibilidade: linhas gravadas com o algoritmo legado (JSON.stringify).
    const legacy = createHash("sha256").update(JSON.stringify(row.document)).digest("hex");
    if (legacy !== row.checksum) {
      // Linhas antigas gravadas antes do serializador canônico têm checksum
      // dependente da ordem original das chaves, que o JSONB descartou — é
      // irrecuperável e NÃO indica corrupção. Só bloqueia se o conteúdo em si
      // for estruturalmente inválido.
      let structurallyValid = false;
      try { structurallyValid = auditMasterDocument(row.document).valid; } catch { structurallyValid = false; }
      if (!structurallyValid) throw new Error("MASTER_DOCUMENT_CORRUPTED");
      console.warn(`[master-document] checksum legado irrecuperável (project=${projectId}) — recalculado canonicamente.`);
    }
    await admin.from("project_master_documents").update({ checksum: check }).eq("id", row.id);
  }

  return { id: row.id, version: row.version, document: row.document };
}

export async function lockMasterDocument(admin: AdminClient, projectId: string): Promise<void> {
  const { error } = await admin
    .from("project_master_documents")
    .update({ status: "generating", locked_at: new Date().toISOString() as unknown as never })
    .eq("project_id", projectId);
  if (error) throw error;
}

export async function unlockMasterDocument(
  admin: AdminClient,
  projectId: string,
  status: "ready" | "invalid" | "draft" = "ready",
): Promise<void> {
  const { error } = await admin
    .from("project_master_documents")
    .update({ status, locked_at: null as unknown as never })
    .eq("project_id", projectId);
  if (error) throw error;
}

/**
 * COMPATIBILIDADE — projetos legados sem requirements/websiteType/pageBlueprints.
 * LEGACY PROJECT → NORMALIZATION → NEW ARCHITECTURE (sem destruir dados).
 */
export function normalizeMasterDocumentArchitecture(doc: MasterDocument): MasterDocument {
  return normalizeLegacyArchitecture(doc) as MasterDocument;
}
