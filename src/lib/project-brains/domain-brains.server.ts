/**
 * NEXORA — DOMAIN BRAINS (blocos 6 a 14).
 *
 * Design, UX, Component, Frontend, Backend, Database, Auth, API e Integration.
 * Cada cérebro analisa o estado REAL do projeto. Nada é reescrito aqui:
 * eles produzem diagnóstico e diretriz para o pipeline já existente.
 */
import { loadProjectContext } from "./context-engine.server";
import { report, type BrainReport, type Db, type Finding } from "./types";

type Doc = Record<string, any> | undefined;

const docOf = (md: Record<string, any> | null | undefined): Doc =>
  (md?.["document"] as Record<string, any> | undefined) ?? undefined;

/** 6 — DESIGN BRAIN: consistência visual do projeto real. */
export async function analyzeDesign(db: Db, projectId: string): Promise<BrainReport<Record<string, unknown>>> {
  const snap = await loadProjectContext(db, projectId, ["project", "pages", "components"]);
  const findings: Finding[] = [];
  const unavailable: string[] = [];

  const styles = (snap.components ?? []).map((c) => (c["styles"] ?? {}) as Record<string, any>);
  const fonts = new Set<string>();
  const colors = new Set<string>();
  const spacings = new Set<string>();
  for (const s of styles) {
    if (s["fontFamily"]) fonts.add(String(s["fontFamily"]));
    for (const k of ["color", "backgroundColor", "borderColor"]) if (s[k]) colors.add(String(s[k]));
    for (const k of ["padding", "margin", "gap"]) if (s[k]) spacings.add(String(s[k]));
  }
  if (!styles.length) unavailable.push("styles");
  if (fonts.size > 3) findings.push({ level: "warning", code: "TYPOGRAPHY_DRIFT", message: `${fonts.size} famílias tipográficas em uso.` });
  if (colors.size > 16) findings.push({ level: "warning", code: "COLOR_DRIFT", message: `${colors.size} cores distintas — risco de inconsistência.` });

  return report("design", { fonts: [...fonts], colors: [...colors], spacings: [...spacings], componentsAnalyzed: styles.length }, findings, unavailable);
}

/** 7 — UX BRAIN: navegação, fluxos, formulários e estados. */
export async function analyzeUx(db: Db, projectId: string): Promise<BrainReport<Record<string, unknown>>> {
  const snap = await loadProjectContext(db, projectId, ["pages", "components"]);
  const findings: Finding[] = [];
  const pages = snap.pages ?? [];
  const comps = snap.components ?? [];
  const types = comps.map((c) => String(c["type"] ?? "").toLowerCase());

  const hasNav = types.some((t) => t.includes("nav") || t.includes("header") || t.includes("menu"));
  const hasForm = types.some((t) => t.includes("form") || t.includes("contact"));
  const hasCta = types.some((t) => t.includes("cta") || t.includes("button") || t.includes("hero"));

  if (pages.length > 1 && !hasNav) findings.push({ level: "error", code: "NO_NAVIGATION", message: "Projeto multipágina sem navegação." });
  if (!hasCta) findings.push({ level: "warning", code: "NO_CTA", message: "Nenhum ponto de conversão/ação identificado." });

  const unavailable = pages.length ? [] : ["pages"];
  return report("ux", { pages: pages.length, hasNav, hasForm, hasCta }, findings, unavailable);
}

/** 8 + 23 — COMPONENT BRAIN e COMPONENT INTELLIGENCE: reuso antes de criar. */
export async function analyzeComponents(db: Db, projectId: string): Promise<BrainReport<Record<string, unknown>>> {
  const snap = await loadProjectContext(db, projectId, ["pages", "components"]);
  const comps = snap.components ?? [];
  const byType = new Map<string, number>();
  const signatures = new Map<string, string[]>();

  for (const c of comps) {
    const type = String(c["type"] ?? "unknown");
    byType.set(type, (byType.get(type) ?? 0) + 1);
    const sig = JSON.stringify(c["content"] ?? {}).slice(0, 400);
    signatures.set(sig, [...(signatures.get(sig) ?? []), type]);
  }

  const duplicates = [...signatures.entries()]
    .filter(([, list]) => list.length > 1)
    .map(([, list]) => ({ type: list[0]!, occurrences: list.length }));

  const findings: Finding[] = duplicates.length
    ? [{ level: "warning", code: "DUPLICATE_COMPONENTS", message: `${duplicates.length} conteúdos de componente duplicados — reutilize em vez de recriar.` }]
    : [];

  return report(
    "component",
    { reusable: [...byType.entries()].map(([type, count]) => ({ type, count })), duplicates, total: comps.length },
    findings,
    comps.length ? [] : ["components"],
  );
}

/** Recomenda reuso de componente antes da criação. */
export async function resolveComponentReuse(db: Db, projectId: string, wantedType: string) {
  const snap = await loadProjectContext(db, projectId, ["components"]);
  const wanted = wantedType.toLowerCase();
  const existing = (snap.components ?? []).map((c) => String(c["type"] ?? ""));
  const exact = existing.find((t) => t.toLowerCase() === wanted);
  const similar = existing.filter((t) => t.toLowerCase().includes(wanted) || wanted.includes(t.toLowerCase()));
  return {
    decision: exact ? "reuse" : similar.length ? "adapt" : "create",
    match: exact ?? similar[0] ?? null,
    candidates: [...new Set(similar)],
  };
}

/** 9 — FRONTEND BRAIN. */
export async function analyzeFrontend(db: Db, projectId: string): Promise<BrainReport<Record<string, unknown>>> {
  const snap = await loadProjectContext(db, projectId, ["project", "pages", "components"]);
  const findings: Finding[] = [];
  const pages = snap.pages ?? [];
  const drafts = pages.filter((p) => String(p["status"]) !== "published");
  const emptyPages = pages.filter((p) => !(snap.components ?? []).some((c) => c["page_id"] === p["id"]));
  for (const p of emptyPages) findings.push({ level: "error", code: "EMPTY_PAGE", message: `Página sem componentes: ${p["slug"]}` });

  return report(
    "frontend",
    {
      routes: pages.map((p) => `/${String(p["slug"]).replace(/^\//, "")}`),
      pages: pages.length,
      components: (snap.components ?? []).length,
      drafts: drafts.length,
    },
    findings,
    pages.length ? [] : ["pages"],
  );
}

/** 10 — BACKEND BRAIN. */
export async function analyzeBackend(db: Db, projectId: string): Promise<BrainReport<Record<string, unknown>>> {
  const snap = await loadProjectContext(db, projectId, ["master_document", "requirements"]);
  const doc = docOf(snap.masterDocument);
  const unavailable: string[] = [];
  if (!doc) unavailable.push("master_document");

  const rules: any[] = Array.isArray(doc?.["businessRules"]) ? doc!["businessRules"] : [];
  const services: any[] = Array.isArray(doc?.["services"]) ? doc!["services"] : [];
  const webhooks: any[] = Array.isArray(doc?.["webhooks"]) ? doc!["webhooks"] : [];
  if (!rules.length) unavailable.push("business_rules");

  return report("backend", { services: services.length, businessRules: rules.length, webhooks: webhooks.length }, [], unavailable);
}

/** 11 + 24 — DATABASE BRAIN e DATABASE INTELLIGENCE. Nunca destrutivo. */
export async function analyzeDatabase(db: Db, projectId: string): Promise<BrainReport<Record<string, unknown>>> {
  const snap = await loadProjectContext(db, projectId, ["master_document", "components"]);
  const doc = docOf(snap.masterDocument);
  const entities: any[] = Array.isArray(doc?.["entities"]) ? doc!["entities"] : [];
  const findings: Finding[] = [];
  const unavailable = entities.length ? [] : ["entities"];

  const compTypes = (snap.components ?? []).map((c) => String(c["type"] ?? "").toLowerCase());
  const tables = entities.map((e) => {
    const name = String(e?.name ?? e);
    const fields: any[] = Array.isArray(e?.fields) ? e.fields : [];
    const relations = fields.filter((f) => String(f?.type ?? "").includes("ref") || f?.references).map((f) => String(f.references ?? f.name));
    const consumers = compTypes.filter((t) => t.includes(name.toLowerCase()));
    if (!e?.rls && !e?.policies) {
      findings.push({ level: "warning", code: "RLS_UNDECLARED", message: `Entidade ${name} sem política de acesso declarada.` });
    }
    return { name, fields: fields.length, relations, apis: [`/${name}`], components: consumers };
  });

  return report("database", { tables, destructiveAllowed: false }, findings, unavailable);
}

/** 12 — AUTH BRAIN: preserva o sistema atual. */
export async function analyzeAuth(db: Db, projectId: string): Promise<BrainReport<Record<string, unknown>>> {
  const snap = await loadProjectContext(db, projectId, ["master_document", "pages"]);
  const doc = docOf(snap.masterDocument);
  const roles: any[] = Array.isArray(doc?.["roles"]) ? doc!["roles"] : [];
  const permissions: any[] = Array.isArray(doc?.["permissions"]) ? doc!["permissions"] : [];
  const authPages = (snap.pages ?? []).filter((p) => /login|auth|entrar|cadastro|signup/i.test(String(p["slug"])));
  const unavailable = roles.length ? [] : ["roles"];
  return report(
    "auth",
    { roles: roles.map((r) => String(r?.name ?? r)), permissions: permissions.length, authPages: authPages.map((p) => String(p["slug"])), preserveExisting: true },
    [],
    unavailable,
  );
}

/** 13 + 25 — API BRAIN e API INTELLIGENCE: contratos preservados. */
export async function analyzeApi(db: Db, projectId: string): Promise<BrainReport<Record<string, unknown>>> {
  const snap = await loadProjectContext(db, projectId, ["master_document", "components"]);
  const doc = docOf(snap.masterDocument);
  const entities: any[] = Array.isArray(doc?.["entities"]) ? doc!["entities"] : [];
  const declared: any[] = Array.isArray(doc?.["apis"]) ? doc!["apis"] : [];
  const compTypes = (snap.components ?? []).map((c) => String(c["type"] ?? "").toLowerCase());

  const endpoints = [
    ...entities.map((e) => {
      const name = String(e?.name ?? e);
      return {
        endpoint: `/${name}`,
        service: `${name}Service`,
        database: name,
        frontend: compTypes.filter((t) => t.includes(name.toLowerCase())),
        auth: true,
      };
    }),
    ...declared.map((a) => ({
      endpoint: String(a?.path ?? a?.name ?? a),
      service: String(a?.service ?? ""),
      database: String(a?.entity ?? ""),
      frontend: [] as string[],
      auth: a?.public !== true,
    })),
  ];

  return report("api", { endpoints, contractsLocked: true }, [], endpoints.length ? [] : ["apis"]);
}

/** 14 — INTEGRATION BRAIN: CONNECT → CONFIGURE → TEST → MONITOR → RECONNECT. */
export const INTEGRATION_LIFECYCLE = ["CONNECT", "CONFIGURE", "TEST", "MONITOR", "RECONNECT"] as const;

export async function analyzeIntegrations(db: Db, projectId: string): Promise<BrainReport<Record<string, unknown>>> {
  const snap = await loadProjectContext(db, projectId, ["master_document"]);
  const doc = docOf(snap.masterDocument);
  const integrations: any[] = Array.isArray(doc?.["integrations"]) ? doc!["integrations"] : [];
  const items = integrations.map((i) => ({
    name: String(i?.name ?? i),
    stage: String(i?.stage ?? "CONNECT"),
    configured: Boolean(i?.config),
  }));
  return report("integration", { lifecycle: INTEGRATION_LIFECYCLE, integrations: items }, [], items.length ? [] : ["integrations"]);
}

export const DomainBrains = {
  analyzeDesign,
  analyzeUx,
  analyzeComponents,
  resolveComponentReuse,
  analyzeFrontend,
  analyzeBackend,
  analyzeDatabase,
  analyzeAuth,
  analyzeApi,
  analyzeIntegrations,
};
