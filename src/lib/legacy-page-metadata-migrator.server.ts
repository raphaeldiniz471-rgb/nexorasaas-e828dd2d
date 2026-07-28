/**
 * LEGACY PAGE METADATA MIGRATOR — camada de compatibilidade.
 *
 * Projetos criados antes da arquitetura de rastreabilidade possuem páginas em
 * `builder_pages` sem `meta.origin` / `meta.trace` / `meta.why` /
 * `meta.evidence`, o que faz o Renderer bloquear com RENDER_PAGE_WITHOUT_ORIGIN.
 *
 * Este módulo NÃO relaxa a validação: ele RECONSTRÓI o metadado a partir de
 * fontes documentais reais já persistidas (Documento Mestre, Frontend
 * Manifest, blueprint materializado e page_components existentes) e grava a
 * correção no banco. Sem nenhuma fonte documental → bloqueio explícito.
 */

export type LegacyPageRow = {
  id: string;
  slug: string;
  title?: string | null;
  meta?: Record<string, unknown> | null;
};

export type LegacyMigrationSources = {
  /** Documento Mestre persistido (project_master_documents.document). */
  masterDocument?: Record<string, unknown> | null;
  /** spec.frontend (FrontendManifest) — screens/navigation. */
  frontendManifest?: {
    screens?: Array<{ route?: string; title?: string; origin?: string; component?: string; kind?: string }>;
    navigation?: { items?: Array<{ route?: string; label?: string; origin?: string }> } | null;
  } | null;
  /** Páginas do blueprint materializado (spec.manifest.blueprint.pages). */
  blueprintPages?: Array<{ slug?: string; title?: string; type?: string; module?: string; meta?: Record<string, unknown> }>;
  /** Tipos de componentes já materializados por page_id. */
  componentKindsByPage?: Record<string, string[]>;
};

export type LegacyMigrationReport = {
  total: number;
  migrated: string[];
  alreadyValid: string[];
  blocked: Array<{ slug: string; reason: string }>;
  hasSource: boolean;
};

const OFFICIAL_ORIGINS = new Set([
  "master_document",
  "product_reasoning",
  "business_runtime",
  "frontend_manifest",
  "role_experience_manifest",
  "r24_contract_layer",
]);

const norm = (s: unknown) => String(s ?? "").toLowerCase().replace(/^\/+|\/+$/g, "").trim();

/** Metadado completo conforme o contrato do Renderer/UI Composer. */
export function isPageMetaComplete(meta: unknown): boolean {
  const m = (meta ?? {}) as Record<string, unknown>;
  const origin = typeof m.origin === "string" ? m.origin : "";
  return (
    !!origin &&
    OFFICIAL_ORIGINS.has(origin) &&
    !!m.trace &&
    typeof m.trace === "object" &&
    typeof m.why === "string" &&
    !!m.why.trim() &&
    Array.isArray(m.evidence) &&
    m.evidence.length > 0
  );
}

/** Existe alguma fonte documental capaz de sustentar a reconstrução? */
export function hasDocumentarySource(sources: LegacyMigrationSources): boolean {
  if (sources.masterDocument && Object.keys(sources.masterDocument).length) return true;
  if (sources.frontendManifest?.screens?.length) return true;
  if (sources.blueprintPages?.length) return true;
  const kinds = sources.componentKindsByPage ?? {};
  return Object.values(kinds).some((k) => k.length > 0);
}

/**
 * Reconstrói o metadado oficial de UMA página legada.
 * Retorna `null` quando não há nenhuma evidência documental para a página.
 */
export function rebuildPageMeta(
  page: LegacyPageRow,
  sources: LegacyMigrationSources,
): Record<string, unknown> | null {
  const current = (page.meta ?? {}) as Record<string, unknown>;
  const slug = norm(page.slug);
  const evidence: string[] = [];

  // 1) blueprint materializado (mesma cadeia oficial)
  const bp = (sources.blueprintPages ?? []).find((p) => norm(p.slug) === slug);
  const bpMeta = (bp?.meta ?? {}) as Record<string, unknown>;
  if (bp) evidence.push(`blueprint.pages:${bp.slug ?? slug}`);

  // 2) Frontend Manifest
  const screen = (sources.frontendManifest?.screens ?? []).find((s) => norm(s.route) === slug);
  if (screen) evidence.push(`frontend_manifest.screens:${screen.route}`);
  const navItem = (sources.frontendManifest?.navigation?.items ?? []).find((i) => norm(i.route) === slug);
  if (navItem) evidence.push(`frontend_manifest.navigation:${navItem.route}`);

  // 3) Documento Mestre
  const md = sources.masterDocument ?? null;
  if (md) evidence.push("project_master_documents.document");

  // 4) Componentes já materializados
  const kinds = sources.componentKindsByPage?.[page.id] ?? [];
  if (kinds.length) evidence.push(`page_components:${Array.from(new Set(kinds)).slice(0, 6).join(",")}`);

  if (!evidence.length) return null;

  const inheritedOrigin = typeof bpMeta.origin === "string" && OFFICIAL_ORIGINS.has(bpMeta.origin)
    ? (bpMeta.origin as string)
    : typeof current.origin === "string" && OFFICIAL_ORIGINS.has(current.origin)
      ? (current.origin as string)
      : screen || navItem
        ? "frontend_manifest"
        : md
          ? "master_document"
          : "r24_contract_layer";

  const sourceModule = String(
    (bpMeta.module as string) ?? (current.module as string) ?? screen?.origin ?? navItem?.origin ?? "",
  ) || undefined;

  const trace =
    bpMeta.trace && typeof bpMeta.trace === "object"
      ? (bpMeta.trace as Record<string, unknown>)
      : {
          origin: inheritedOrigin,
          sourceModule,
          sourceFeature: screen?.kind ?? (current.type as string) ?? undefined,
          justification: "Reconstrução de rastreabilidade para projeto pré-migração (legacy compatibility).",
          migratedAt: new Date().toISOString(),
          migration: "legacy_page_metadata_migrator",
        };

  const why =
    (typeof bpMeta.why === "string" && bpMeta.why.trim() && bpMeta.why) ||
    (typeof current.why === "string" && current.why.trim() && current.why) ||
    (screen
      ? `Tela declarada no Frontend Manifest (${screen.title ?? screen.route}).`
      : bp
        ? `Página materializada pelo UI Composer (${bp.title ?? bp.slug}).`
        : `Página existente no projeto, sustentada pelo Documento Mestre e componentes materializados.`);

  return {
    ...current,
    origin: inheritedOrigin,
    trace,
    why,
    evidence: Array.isArray(current.evidence) && current.evidence.length ? current.evidence : evidence,
    legacyMigrated: true,
  };
}

type AdminLike = {
  from: (table: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
};

/**
 * Executa a migração para um projeto. Idempotente: páginas já válidas são
 * ignoradas. Retorna relatório com bloqueios explícitos.
 */
export async function migrateLegacyPageMetadata(
  admin: AdminLike,
  projectId: string,
): Promise<LegacyMigrationReport> {
  const { data: pagesRaw } = await admin
    .from("builder_pages")
    .select("id, slug, title, meta")
    .eq("project_id", projectId);
  const pages = (pagesRaw ?? []) as LegacyPageRow[];
  const report: LegacyMigrationReport = { total: pages.length, migrated: [], alreadyValid: [], blocked: [], hasSource: false };
  if (!pages.length) return report;

  const pending = pages.filter((p) => !isPageMetaComplete(p.meta));
  report.alreadyValid = pages.filter((p) => isPageMetaComplete(p.meta)).map((p) => p.slug);
  if (!pending.length) {
    report.hasSource = true;
    return report;
  }

  const { data: specRow } = await admin
    .from("system_specs")
    .select("manifest")
    .eq("project_id", projectId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const manifest = ((specRow as { manifest?: Record<string, unknown> } | null)?.manifest ?? {}) as Record<string, unknown>;

  const { data: mdRow } = await admin
    .from("project_master_documents")
    .select("document")
    .eq("project_id", projectId)
    .maybeSingle();

  const { data: comps } = await admin
    .from("page_components")
    .select("page_id, type")
    .in("page_id", pending.map((p) => p.id));
  const componentKindsByPage: Record<string, string[]> = {};
  for (const c of ((comps ?? []) as Array<{ page_id: string; type: string }>)) {
    (componentKindsByPage[c.page_id] ??= []).push(c.type);
  }

  const sources: LegacyMigrationSources = {
    masterDocument: (mdRow as { document?: Record<string, unknown> } | null)?.document ?? null,
    frontendManifest: (manifest.frontend ?? null) as LegacyMigrationSources["frontendManifest"],
    blueprintPages: ((manifest.blueprint as { pages?: unknown[] } | undefined)?.pages ?? []) as LegacyMigrationSources["blueprintPages"],
    componentKindsByPage,
  };
  report.hasSource = hasDocumentarySource(sources);

  const updates: Array<{ page: LegacyPageRow; meta: Record<string, unknown> }> = [];
  for (const page of pending) {
    const meta = report.hasSource ? rebuildPageMeta(page, sources) : null;
    if (!meta) {
      report.blocked.push({
        slug: page.slug,
        reason: "Nenhuma fonte documental (Documento Mestre, Frontend Manifest, blueprint ou componentes) disponível para reconstruir a rastreabilidade desta página.",
      });
      continue;
    }
    updates.push({ page, meta });
  }

  // Projetos legados podem ter centenas de páginas. Persistir uma por vez
  // excedia o tempo do preview; lotes limitados mantêm baixa pressão no banco.
  for (let i = 0; i < updates.length; i += 20) {
    const batch = updates.slice(i, i + 20);
    const results = await Promise.all(batch.map(({ page, meta }) =>
      admin.from("builder_pages").update({ meta }).eq("id", page.id),
    ));
    for (let j = 0; j < results.length; j += 1) {
      const error = (results[j] as { error?: { message?: string } | null } | null)?.error;
      if (error) {
        throw new Error(`LEGACY_PAGE_METADATA_WRITE_FAILED:${batch[j].page.slug}:${error.message ?? "unknown"}`);
      }
      report.migrated.push(batch[j].page.slug);
    }
  }
  return report;
}
