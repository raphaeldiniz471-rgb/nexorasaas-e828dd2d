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

  // Normaliza slug (""/index/home/inicio → "home") e garante que exista ao menos
  // uma landing pública compatível com findSaasLandingPage(). Sem isso, o preview
  // SaaS cai fora do gate e o header perde os botões "Entrar" / "Criar conta".
  const LANDING_SLUGS = new Set(["", "home", "index", "inicio", "landing"]);
  const norm = (s: unknown) => String(s ?? "").trim().toLowerCase().replace(/^\/+|\/+$/g, "");
  const pages: ManifestPage[] = rawPages.map((p) => {
    const slug = norm(p?.slug);
    const isLanding = LANDING_SLUGS.has(slug);
    return { ...p, slug: isLanding ? "home" : slug, type: isLanding ? "landing" : (p?.type ?? undefined) };
  });

  // CORREÇÃO 3 — nenhuma landing é criada automaticamente. Sem landing vinda da
  // cadeia oficial, a materialização é BLOQUEADA.
  const hasLanding = pages.some(
    (p) => (p.type ?? "").toLowerCase() === "landing" || LANDING_SLUGS.has(norm(p.slug)),
  );
  if (!hasLanding) {
    return { ok: false, pages: 0, components: 0, reason: "LANDING_NOT_GENERATED" };
  }

  let pageCount = 0;
  let compCount = 0;

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i] ?? {};
    const slug = String(p.slug ?? `page-${i}`).slice(0, 120);
    if (!slug) continue;
    const title = String(p.title ?? p.slug ?? `Página ${i + 1}`).slice(0, 200);
    const extraMeta = (p.meta && typeof p.meta === "object") ? p.meta : {};
    const meta = { type: p.type ?? null, module: p.module ?? null, ...extraMeta };


    const { data: pageRow, error: pageErr } = await supabase
      .from("builder_pages")
      .insert({
        project_id: projectId,
        user_id: owner,
        slug,
        title,
        status: "published",
        order_index: i,
        meta: meta as never,
      })
      .select("id")
      .single();
    if (pageErr || !pageRow) {
      console.warn(`[materialize] page insert falhou slug=${slug}`, pageErr);
      continue;
    }
    pageCount++;
    const pageId = (pageRow as { id: string }).id;

    const sections = Array.isArray(p.sections) ? p.sections : [];
    if (!sections.length) continue;

    const rows = sections.map((s, idx) => {
      const kind = String((s as { kind?: string }).kind ?? "section");
      const { kind: _drop, ...content } = s as Record<string, unknown>;
      return {
        page_id: pageId,
        user_id: owner,
        type: kind,
        content: content as never,
        styles: {} as never,
        order_index: idx,
      };
    });
    const { error: compErr } = await supabase.from("page_components").insert(rows);
    if (compErr) {
      console.warn(`[materialize] components insert falhou page=${slug}`, compErr);
      continue;
    }
    compCount += rows.length;
  }

  console.log(`[materialize] project=${projectId} pages=${pageCount} components=${compCount}`);
  return { ok: true, pages: pageCount, components: compCount };
}
