/**
 * Materialize Project — server-only.
 *
 * Converte `system_specs.manifest.blueprint.pages` em linhas reais em
 * `builder_pages` + `page_components` — a fonte primária de edição da Nexora.
 *
 * Idempotente: se o projeto já possui builder_pages, retorna sem sobrescrever.
 * Chamado tanto pelo pipeline de criação (após inserir o spec) quanto pelo
 * Edit Orchestrator (auto-migração de projetos legados na 1ª edição).
 */

type Supa = any;

type ManifestPage = {
  slug?: string;
  title?: string;
  type?: string;
  module?: string;
  sections?: Array<Record<string, unknown>>;
  /** meta livre — propaga role/trace do RoleExperienceManifest */
  meta?: Record<string, unknown>;
};

export async function materializeProjectPages(
  supabase: Supa,
  projectId: string,
  userId: string,
): Promise<{ ok: boolean; pages: number; components: number; skipped?: boolean; reason?: string }> {
  // Já materializado?
  const { data: existing } = await supabase
    .from("builder_pages")
    .select("id")
    .eq("project_id", projectId)
    .limit(1);
  if (existing && existing.length > 0) {
    return { ok: true, pages: 0, components: 0, skipped: true, reason: "ALREADY_MATERIALIZED" };
  }

  // Última versão do spec
  const { data: spec } = await supabase
    .from("system_specs")
    .select("id,manifest,user_id")
    .eq("project_id", projectId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!spec) return { ok: false, pages: 0, components: 0, reason: "NO_SPEC" };

  const owner = (spec as { user_id?: string }).user_id ?? userId;
  const manifest = (spec as { manifest?: Record<string, unknown> }).manifest ?? {};
  const blueprint = (manifest as { blueprint?: { pages?: ManifestPage[] } }).blueprint ?? {};
  const rawPages: ManifestPage[] = Array.isArray(blueprint.pages) ? blueprint.pages : [];
  if (!rawPages.length) return { ok: false, pages: 0, components: 0, reason: "NO_PAGES_IN_MANIFEST" };

  // PROBLEMA 5 — materialização NÃO decide nada: não reescreve slug, não
  // reescreve tipo, não infere landing. Apenas persiste o que a cadeia oficial
  // (UI Composer) produziu. Página sem slug = bloqueio.
  const seenSlugs = new Set<string>();
  const pages: ManifestPage[] = rawPages.filter((page) => {
    const slug = String(page?.slug ?? "").trim().toLowerCase().replace(/^\/+|\/+$/g, "") || "home";
    if (seenSlugs.has(slug)) return false;
    seenSlugs.add(slug);
    return true;
  });
  const missingSlug = pages.some((p) => !String(p?.slug ?? "").trim());
  if (missingSlug) {
    return { ok: false, pages: 0, components: 0, reason: "PAGE_SLUG_MISSING" };
  }
  const m = manifest as {
    intent?: string;
    projectIntent?: string;
    projectType?: string;
    category?: string;
    systemType?: string;
    intention?: { intent?: string };
    applicationDatabase?: unknown;
    applicationDb?: unknown;
  };
  const intent = String(m.projectIntent ?? m.intention?.intent ?? m.intent ?? m.projectType ?? m.category ?? m.systemType ?? "").toLowerCase();

  const isApplication =
    intent.includes("application") ||
    intent === "app" ||
    !!m.applicationDatabase ||
    !!m.applicationDb;

  const hasLanding = pages.some((p) => (p.type ?? "").toLowerCase() === "landing");
  // Aplicativos não têm landing: a entrada é home/dashboard.
  if (!hasLanding && !isApplication) {
    return { ok: false, pages: 0, components: 0, reason: "LANDING_NOT_GENERATED" };
  }



  // Inserção em LOTE: 1 insert para todas as páginas + 1 insert para todos os
  // componentes. Reduz o tempo de materialização (antes: 2 roundtrips/página).
  const pageRows = pages.map((p, i) => {
    const extraMeta = p.meta && typeof p.meta === "object" ? p.meta : {};
    return {
      project_id: projectId,
      user_id: owner,
      slug: String(p.slug).slice(0, 120),
      title: String(p.title ?? p.slug).slice(0, 200),
      status: "published",
      order_index: i,
      meta: { type: p.type ?? null, module: p.module ?? null, ...extraMeta } as never,
    };
  });

  const { data: inserted, error: pagesErr } = await supabase
    .from("builder_pages")
    .insert(pageRows)
    .select("id,order_index");

  if (pagesErr || !inserted?.length) {
    console.warn("[materialize] insert em lote de páginas falhou", pagesErr);
    return { ok: false, pages: 0, components: 0, reason: "PAGES_INSERT_FAILED" };
  }

  const idByOrder = new Map<number, string>();
  for (const row of inserted as Array<{ id: string; order_index: number }>) {
    idByOrder.set(Number(row.order_index), String(row.id));
  }

  const compRows: Array<Record<string, unknown>> = [];
  pages.forEach((p, i) => {
    const pageId = idByOrder.get(i);
    if (!pageId) return;
    const sections = Array.isArray(p.sections) ? p.sections : [];
    sections.forEach((s, idx) => {
      const kind = String((s as { kind?: string }).kind ?? "section");
      const { kind: _drop, ...content } = s as Record<string, unknown>;
      compRows.push({
        page_id: pageId,
        user_id: owner,
        type: kind,
        content: content as never,
        styles: {} as never,
        order_index: idx,
      });
    });
  });

  let compCount = 0;
  for (let i = 0; i < compRows.length; i += 200) {
    const chunk = compRows.slice(i, i + 200);
    const { error } = await supabase.from("page_components").insert(chunk);
    if (error) {
      console.warn("[materialize] insert em lote de componentes falhou", error);
      return { ok: false, pages: inserted.length, components: compCount, reason: "COMPONENTS_INSERT_FAILED" };
    }
    compCount += chunk.length;
  }

  const pageCount = inserted.length;
  console.log(`[materialize] project=${projectId} pages=${pageCount} components=${compCount}`);
  return { ok: true, pages: pageCount, components: compCount };
}

