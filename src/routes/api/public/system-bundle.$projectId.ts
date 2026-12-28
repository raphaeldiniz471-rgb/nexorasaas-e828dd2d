/**
 * Bundle público do SystemSpec (read-only). Usado por /sys/$projectId para
 * que preview e site publicado renderizem com o MESMO componente React
 * (SystemRenderEngine). Validação por token (?t=preview_token) OU slug
 * publicado (?pub=<slug>).
 */
import { createFileRoute } from "@tanstack/react-router";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });

export const Route = createFileRoute("/api/public/system-bundle/$projectId")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const url = new URL(request.url);
        const token = url.searchParams.get("t") ?? "";
        const pub = url.searchParams.get("pub") ?? "";
        if (!token && !pub) return json({ error: "missing_auth" }, 400);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        let authorized = false;
        const { data: project } = await supabaseAdmin
          .from("ai_builder_projects")
          .select("id,preview_token")
          .eq("id", params.projectId)
          .maybeSingle();
        if (!project) return json({ error: "not_found" }, 404);
        if (token && (project as { preview_token?: string }).preview_token === token) authorized = true;
        if (!authorized && pub) {
          const { data: pubRow } = await supabaseAdmin
            .from("published_sites")
            .select("project_id")
            .eq("slug", pub)
            .maybeSingle();
          if (pubRow?.project_id === params.projectId) authorized = true;
        }
        if (!authorized) return json({ error: "forbidden" }, 403);

        const { data: spec } = await supabaseAdmin
          .from("system_specs")
          .select("*")
          .eq("project_id", params.projectId)
          .order("version", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!spec) return json({ error: "no_spec" }, 404);

        // Auto-recuperação de projetos gerados antes da materialização atual.
        const { count: pageCount } = await supabaseAdmin
          .from("builder_pages")
          .select("id", { count: "exact", head: true })
          .eq("project_id", params.projectId);
        if (!pageCount) {
          const { materializeProjectPages } = await import("@/lib/materialize-project.server");
          const recovered = await materializeProjectPages(
            supabaseAdmin as never,
            params.projectId,
            String((spec as { user_id?: string }).user_id ?? ""),
          );
          if (!recovered.ok) return json({ error: recovered.reason ?? "materialization_failed" }, 409);
        }

        // COMPATIBILIDADE — projetos anteriores à arquitetura de rastreabilidade
        // têm páginas sem meta.origin/trace/why/evidence. Reconstrói a partir de
        // fontes documentais reais ANTES do render (nunca relaxa a validação).
        try {
          const { migrateLegacyPageMetadata } = await import("@/lib/legacy-page-metadata-migrator.server");
          const rep = await migrateLegacyPageMetadata(supabaseAdmin as never, params.projectId);
          if (rep.blocked.length) {
            return json(
              { error: "LEGACY_PAGE_METADATA_UNRECOVERABLE", detail: rep.blocked },
              409,
            );
          }
        } catch (e) {
          console.error("[legacy-migrator] falhou:", (e as Error).message);
          return json(
            { error: "LEGACY_PAGE_METADATA_MIGRATION_FAILED", detail: (e as Error).message },
            500,
          );
        }

        const [{ data: entities }, { data: states }, { data: flows }, { data: records }, { data: roles }, { data: permissions }, { data: builderPages }] = await Promise.all([
          supabaseAdmin.from("system_entities").select("*").eq("spec_id", spec.id).order("order_index"),
          supabaseAdmin.from("system_states").select("*").eq("spec_id", spec.id),
          supabaseAdmin.from("system_flows").select("*").eq("spec_id", spec.id),
          supabaseAdmin.from("system_records").select("*").eq("spec_id", spec.id).order("order_index"),
          supabaseAdmin.from("system_roles").select("*").eq("spec_id", spec.id),
          supabaseAdmin.from("system_permissions").select("*").eq("spec_id", spec.id),
          supabaseAdmin.from("builder_pages").select("id, slug, title, order_index, meta").eq("project_id", params.projectId).order("order_index", { ascending: true }),
        ]);

        // Componentes materializados por página (fonte primária do renderer).
        let pageComponents: unknown[] = [];
        if (builderPages && builderPages.length > 0) {
          const ids = builderPages.map((p) => p.id as string);
          const { data: pc } = await supabaseAdmin
            .from("page_components")
            .select("page_id, type, content, styles, order_index")
            .in("page_id", ids)
            .order("order_index", { ascending: true });
          pageComponents = pc ?? [];
        }

        return json({
          spec,
          entities: entities ?? [],
          states: states ?? [],
          flows: flows ?? [],
          records: records ?? [],
          roles: roles ?? [],
          permissions: permissions ?? [],
          builderPages: builderPages ?? [],
          pageComponents,
        });
      },
    },
  },
});
