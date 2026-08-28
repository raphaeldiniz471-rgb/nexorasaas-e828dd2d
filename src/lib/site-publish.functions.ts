import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { repairSiteHtmlImages, sanitizeSiteHtmlImages } from "./site-image-utils";
import { z } from "zod";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,40}$/;
const DOMAIN_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.[a-z]{2,})+$/i;

function normalizeSlug(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/** Publica o projeto do AI Builder em uma URL Nexora. */
export const publishProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), slug: z.string().trim().min(3).max(80) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const slug = normalizeSlug(data.slug);
    if (!SLUG_RE.test(slug))
      throw new Error("Slug inválido (use 3-40 caracteres, letras, números ou hífens).");

    // Verifica posse do projeto
    const { data: proj } = await supabase
      .from("ai_builder_projects")
      .select("id,name,current_version_id")
      .eq("id", data.projectId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!proj) throw new Error("Projeto não encontrado.");

    // SYSTEM-FIRST: spec tem prioridade sobre HTML.
    // SOBERANIA: Publicação exige persistência prévia de artefatos.
    const { data: sysSpec } = await supabase
      .from("system_specs")
      .select("id,system_type,intention,manifest,version")
      .eq("project_id", proj.id)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    // Fallback legado: projetos gerados apenas em HTML (sem System Spec) continuam publicáveis.
    let useSpec = !!sysSpec;
    if (sysSpec) {
      const { data: pages } = await supabase
        .from("builder_pages")
        .select("id")
        .eq("project_id", proj.id)
        .limit(1);
      if (!pages || pages.length === 0) useSpec = false;
    }

    if (!useSpec && !proj.current_version_id) {
      throw new Error("Não é possível publicar: gere o projeto primeiro.");
    }

    let spec: unknown;
    if (useSpec && sysSpec) {
      const [{ data: entities }, { data: states }, { data: flows }, { data: records }] = await Promise.all([
        supabase.from("system_entities").select("*").eq("spec_id", sysSpec.id).order("order_index"),
        supabase.from("system_states").select("*").eq("spec_id", sysSpec.id),
        supabase.from("system_flows").select("*").eq("spec_id", sysSpec.id),
        supabase.from("system_records").select("*").eq("spec_id", sysSpec.id).order("order_index"),
      ]);
      spec = {
        kind: "nexora-system",
        version: sysSpec.version,
        system_type: sysSpec.system_type,
        intention: sysSpec.intention,
        manifest: sysSpec.manifest,
        entities: entities ?? [],
        states: states ?? [],
        flows: flows ?? [],
        records: records ?? [],
      };
    } else {
      if (!proj.current_version_id) throw new Error("Gere uma versão antes de publicar.");
      const { data: ver } = await supabase
        .from("ai_builder_versions")
        .select("html")
        .eq("id", proj.current_version_id)
        .eq("project_id", proj.id)
        .eq("user_id", userId)
        .maybeSingle();
      if (!ver?.html) throw new Error("Versão atual sem conteúdo.");
      const safeHtml = repairSiteHtmlImages(sanitizeSiteHtmlImages(ver.html, [], proj.name ?? ""), [], proj.name ?? "");

      /* V9 — RUNTIME VISUAL GATE: valida o estilo EFETIVO antes de publicar. */
      const [{ loadCanonicalEditContext }, { runRuntimeVisualGate }, { tokensToProjectCss }] = await Promise.all([
        import("./chat-edit/canonical-context.server"),
        import("./visual-runtime/runtime-gate"),
        import("./design-tokens"),
      ]);
      const ctx = await loadCanonicalEditContext({
        projectId: proj.id,
        userId,
        projectName: proj.name,
      });
      const gate = runRuntimeVisualGate({
        html: safeHtml,
        tokens: ctx.tokens,
        constraints: ctx.constraints,
        extraCss: tokensToProjectCss(ctx.tokens),
        strict: true,
      });
      console.log("[publish][v9-runtime]", { projectId: proj.id, legacy: ctx.legacy, ...gate.telemetry, decision: gate.decision });
      if (gate.decision === "BLOCK") {
        throw new Error(
          `Publicação bloqueada: o site renderizado desrespeita o que você pediu.\n${gate.reasons.slice(0, 4).join("\n")}`,
        );
      }

      spec = { kind: "ai-builder", html: safeHtml };
    }

    // Slug livre (ou já pertence ao usuário)
    const { data: existing } = await supabase
      .from("published_sites")
      .select("id,user_id,project_id")
      .eq("slug", slug)
      .maybeSingle();
    if (existing && existing.user_id !== userId) {
      throw new Error("Essa URL já está em uso. Escolha outra.");
    }
    const specJson = spec as never;

    // Se o slug já pertence ao mesmo usuário mas a outro projeto, reatribui ao projeto atual.

    if (existing) {
      const { error } = await supabase
        .from("published_sites")
        .update({ spec: specJson, project_id: proj.id, updated_at: new Date().toISOString() })
        .eq("id", existing.id)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
    } else {
      // Remove publicação anterior do mesmo projeto (1 slug por projeto)
      await supabase
        .from("published_sites")
        .delete()
        .eq("project_id", proj.id)
        .eq("user_id", userId);
      const { error } = await supabase
        .from("published_sites")
        .insert({ slug, user_id: userId, project_id: proj.id, spec: specJson });
      if (error) {
        if (error.code === "23505") throw new Error("Essa URL já está em uso. Escolha outra.");
        throw new Error(error.message);
      }
    }
    // Garante imagem de capa: se não houver, gera automática via snapshot público.
    const { data: projRow } = await supabase
      .from("ai_builder_projects")
      .select("cover_image_url")
      .eq("id", proj.id)
      .maybeSingle();
    if (!(projRow as { cover_image_url?: string | null } | null)?.cover_image_url) {
      const auto = `https://image.thum.io/get/width/1920/crop/1080/noanimate/https://mynexora.org/s/${slug}`;
      await supabase
        .from("ai_builder_projects")
        .update({ cover_image_url: auto })
        .eq("id", proj.id)
        .eq("user_id", userId);
    }
    return { slug };
  });

/** Define/atualiza a imagem de capa do projeto. */
export const setProjectCover = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({
      projectId: z.string().uuid(),
      url: z.string().url().nullable(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("ai_builder_projects")
      .update({ cover_image_url: data.url })
      .eq("id", data.projectId)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true, url: data.url };
  });


/** Retorna o slug publicado do projeto, se houver. */
export const getProjectPublication = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: site } = await context.supabase
      .from("published_sites")
      .select("slug,updated_at")
      .eq("project_id", data.projectId)
      .eq("user_id", context.userId)
      .maybeSingle();
    return site;
  });

/** Despublica o projeto. */
export const unpublishProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase
      .from("published_sites")
      .delete()
      .eq("project_id", data.projectId)
      .eq("user_id", context.userId);
    return { ok: true };
  });

/** Lista domínios do usuário. */
export const listMyDomains = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("custom_domains")
      .select("id,domain,status,project_id,verified_at,created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    return data ?? [];
  });

/** Visão consolidada: projetos + publicação + domínios conectados. */
export const listMySites = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [projects, published, domains] = await Promise.all([
      supabase
        .from("ai_builder_projects")
        .select("id,name,updated_at,current_version_id,cover_image_url")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false }),
      supabase.from("published_sites").select("project_id,slug,updated_at").eq("user_id", userId),
      supabase.from("custom_domains").select("id,domain,status,project_id").eq("user_id", userId),
    ]);
    const pubMap = new Map((published.data ?? []).map((p) => [p.project_id as string, p]));
    const domMap = new Map<string, Array<{ id: string; domain: string; status: string }>>();
    for (const d of domains.data ?? []) {
      if (!d.project_id) continue;
      const arr = domMap.get(d.project_id) ?? [];
      arr.push({ id: d.id, domain: d.domain, status: d.status });
      domMap.set(d.project_id, arr);
    }
    return (projects.data ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      updated_at: p.updated_at,
      hasVersion: !!p.current_version_id,
      coverImageUrl: (p as { cover_image_url?: string | null }).cover_image_url ?? null,
      publication: pubMap.get(p.id) ?? null,
      domains: domMap.get(p.id) ?? [],
    }));
  });

/** Conecta um domínio próprio (apenas Plano Pro). */
export const addCustomDomain = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { domain: string; projectId?: string | null }) => d)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: prof } = await supabase
      .from("profiles")
      .select("plan")
      .eq("id", userId)
      .maybeSingle();
    if ((prof as { plan?: string } | null)?.plan !== "pro") {
      throw new Error("Conectar domínio externo é exclusivo do Plano Pro.");
    }
    const domain = data.domain
      .toLowerCase()
      .trim()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");
    if (!DOMAIN_RE.test(domain)) throw new Error("Domínio inválido.");

    const { error } = await supabase.from("custom_domains").insert({
      user_id: userId,
      project_id: data.projectId ?? null,
      domain,
      status: "pending",
    });
    if (error) {
      if ((error as { code?: string }).code === "23505")
        throw new Error("Esse domínio já está cadastrado.");
      throw new Error(error.message);
    }
    return { ok: true, domain };
  });

export const removeCustomDomain = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    await context.supabase
      .from("custom_domains")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

/** Vincula/desvincula um domínio existente a um projeto. */
export const setDomainProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string; projectId: string | null }) => d)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("custom_domains")
      .update({ project_id: data.projectId })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ─── Consulta pública de site publicado ─────────────────────────────────────

/** Busca um site publicado pelo slug (público, sem auth). Usado no loader SSR. */
// @security public-endpoint: exposição intencional; validado + rate-limited no handler.
export const fetchPublishedSite = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ slug: z.string().trim().toLowerCase().regex(SLUG_RE) }).parse(d))
  .handler(async ({ data }) => {
    const { consumeRateLimit, rateSubject } = await import("./security/rate-limit.server");
    const gate = await consumeRateLimit("api:public", rateSubject(null));
    if (!gate.allowed) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("published_sites")
      .select("slug, spec, user_id, updated_at")
      .eq("slug", data.slug)
      .maybeSingle();
    if (!row) return null;

    // Detectar plano do dono (para exibir badge)
    let showBadge = true;
    try {
      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("plan")
        .eq("id", row.user_id)
        .maybeSingle();
      showBadge = (prof as { plan?: string } | null)?.plan !== "pro";
    } catch {
      /* badge padrão = true */
    }

    return {
      slug: row.slug,
      spec: row.spec as { kind?: string; html?: string },
      showBadge,
      updatedAt: row.updated_at ?? null,
    };
  });
