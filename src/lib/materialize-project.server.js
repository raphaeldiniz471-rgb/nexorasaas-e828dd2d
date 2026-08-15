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
export async function materializeProjectPages(supabase, projectId, userId) {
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
    if (!spec)
        return { ok: false, pages: 0, components: 0, reason: "NO_SPEC" };
    const owner = spec.user_id ?? userId;
    const manifest = spec.manifest ?? {};
    const blueprint = manifest.blueprint ?? {};
    const rawPages = Array.isArray(blueprint.pages) ? blueprint.pages : [];
    if (!rawPages.length)
        return { ok: false, pages: 0, components: 0, reason: "NO_PAGES_IN_MANIFEST" };
    // PROBLEMA 5 — materialização NÃO decide nada: não reescreve slug, não
    // reescreve tipo, não infere landing. Apenas persiste o que a cadeia oficial
    // (UI Composer) produziu. Página sem slug = bloqueio.
    const pages = rawPages;
    const missingSlug = pages.some((p) => !String(p?.slug ?? "").trim());
    if (missingSlug) {
        return { ok: false, pages: 0, components: 0, reason: "PAGE_SLUG_MISSING" };
    }
    const hasLanding = pages.some((p) => (p.type ?? "").toLowerCase() === "landing");
    if (!hasLanding) {
        return { ok: false, pages: 0, components: 0, reason: "LANDING_NOT_GENERATED" };
    }
    let pageCount = 0;
    let compCount = 0;
    for (let i = 0; i < pages.length; i++) {
        const p = pages[i] ?? {};
        const slug = String(p.slug).slice(0, 120);
        const title = String(p.title ?? p.slug).slice(0, 200);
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
            meta: meta,
        })
            .select("id")
            .single();
        if (pageErr || !pageRow) {
            console.warn(`[materialize] page insert falhou slug=${slug}`, pageErr);
            continue;
        }
        pageCount++;
        const pageId = pageRow.id;
        const sections = Array.isArray(p.sections) ? p.sections : [];
        if (!sections.length)
            continue;
        const rows = sections.map((s, idx) => {
            const kind = String(s.kind ?? "section");
            const { kind: _drop, ...content } = s;
            return {
                page_id: pageId,
                user_id: owner,
                type: kind,
                content: content,
                styles: {},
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
