import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import {
  assertCapability, derivePrefix, loadWorkspaceContext, logActivity, logAudit,
  slugify, validatePrefix,
} from "./workspace.server";
import type { WorkspaceRole } from "./permissions";

export type WorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
  prefix: string;
  logoUrl: string | null;
  description: string | null;
  locale: string;
  timezone: string;
  status: string;
  role: WorkspaceRole;
  isOwner: boolean;
  archivedAt: string | null;
};

function mapWs(row: any, role: WorkspaceRole, userId: string): WorkspaceSummary {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    prefix: row.prefix,
    logoUrl: row.logo_url ?? null,
    description: row.description ?? null,
    locale: row.locale,
    timezone: row.timezone,
    status: row.status,
    role,
    isOwner: row.owner_id === userId,
    archivedAt: row.archived_at ?? null,
  };
}

async function uniqueSlug(supabase: any, base: string) {
  let slug = slugify(base);
  for (let i = 0; i < 12; i++) {
    const { data } = await supabase.from("nx_workspaces").select("id").eq("slug", slug).maybeSingle();
    if (!data) return slug;
    slug = `${slugify(base)}-${Math.random().toString(36).slice(2, 6)}`;
  }
  return `${slugify(base)}-${Date.now().toString(36)}`;
}

/**
 * Contexto obrigatório: lista os workspaces do usuário, criando o primeiro
 * quando necessário e adotando projetos antigos sem workspace.
 */
export const ensureWorkspaces = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const supabase = context.supabase as any;
    const userId = context.userId;

    const load = async () => {
      const [ownedRes, memberRes] = await Promise.all([
        supabase.from("nx_workspaces").select("*").is("deleted_at", null).eq("owner_id", userId),
        supabase.from("nx_ws_members").select("role, nx_workspaces!inner(*)").eq("user_id", userId),
      ]);
      const list: WorkspaceSummary[] = [];
      for (const row of ownedRes.data ?? []) list.push(mapWs(row, "owner", userId));
      for (const row of memberRes.data ?? []) {
        const ws = (row as any).nx_workspaces;
        if (!ws || ws.deleted_at) continue;
        if (list.some((w) => w.id === ws.id)) continue;
        list.push(mapWs(ws, (row as any).role as WorkspaceRole, userId));
      }
      return list.sort((a, b) => a.name.localeCompare(b.name));
    };

    let list = await load();

    if (list.length === 0) {
      const { data: profile } = await supabase
        .from("profiles").select("full_name").eq("id", userId).maybeSingle();
      const name = (profile?.full_name as string | null)?.trim()
        ? `Workspace de ${(profile!.full_name as string).split(" ")[0]}`
        : "Meu Workspace";
      const slug = await uniqueSlug(supabase, name);
      const { data: created, error } = await supabase
        .from("nx_workspaces")
        .insert({ owner_id: userId, name, slug, prefix: derivePrefix(name) })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      await supabase.from("nx_ws_knowledge").insert({ workspace_id: created.id }).select("workspace_id");
      await logActivity({ workspaceId: created.id, actorId: userId, action: "workspace.created", targetType: "workspace", targetId: created.id, targetLabel: name });
      list = [mapWs(created, "owner", userId)];
    }

    // Adota projetos antigos sem workspace no workspace próprio mais antigo.
    const own = list.find((w) => w.isOwner);
    if (own) {
      await supabase
        .from("ai_builder_projects")
        .update({ workspace_id: own.id })
        .eq("user_id", userId)
        .is("workspace_id", null);
    }

    return { workspaces: list };
  });

export const createWorkspace = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { name: string; prefix?: string; description?: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const name = data.name?.trim();
    if (!name || name.length < 2) throw new Error("Informe um nome com pelo menos 2 caracteres.");
    const prefix = data.prefix?.trim() ? validatePrefix(data.prefix) : derivePrefix(name);
    const slug = await uniqueSlug(supabase, name);
    const { data: created, error } = await supabase
      .from("nx_workspaces")
      .insert({ owner_id: context.userId, name, slug, prefix, description: data.description?.trim() || null })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await supabase.from("nx_ws_knowledge").insert({ workspace_id: created.id }).select("workspace_id");
    await logActivity({ workspaceId: created.id, actorId: context.userId, action: "workspace.created", targetType: "workspace", targetId: created.id, targetLabel: name });
    await logAudit({ workspaceId: created.id, actorId: context.userId, category: "workspace", event: "created", resource: "nx_workspaces", resourceId: created.id });
    return mapWs(created, "owner", context.userId);
  });

export const updateWorkspace = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: {
    workspaceId: string; name?: string; prefix?: string; description?: string;
    logoUrl?: string; locale?: string; timezone?: string;
  }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "workspace.update");
    const patch: Record<string, unknown> = {};
    if (data.name !== undefined) {
      const name = data.name.trim();
      if (name.length < 2) throw new Error("Informe um nome com pelo menos 2 caracteres.");
      patch["name"] = name;
    }
    if (data.prefix !== undefined) patch["prefix"] = validatePrefix(data.prefix);
    if (data.description !== undefined) patch["description"] = data.description.trim() || null;
    if (data.logoUrl !== undefined) patch["logo_url"] = data.logoUrl.trim() || null;
    if (data.locale !== undefined) patch["locale"] = data.locale;
    if (data.timezone !== undefined) patch["timezone"] = data.timezone;
    const { data: updated, error } = await supabase
      .from("nx_workspaces").update(patch).eq("id", data.workspaceId).select("*").single();
    if (error) throw new Error(error.message);
    await logActivity({ workspaceId: ctx.workspaceId, actorId: context.userId, action: "workspace.updated", targetType: "workspace", targetId: ctx.workspaceId, targetLabel: updated.name });
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "settings", event: "workspace.updated", details: patch });
    return mapWs(updated, ctx.role, context.userId);
  });

export const archiveWorkspace = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; archived: boolean }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "workspace.update");
    const { error } = await supabase.from("nx_workspaces").update({
      status: data.archived ? "archived" : "active",
      archived_at: data.archived ? new Date().toISOString() : null,
    }).eq("id", data.workspaceId);
    if (error) throw new Error(error.message);
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "workspace", event: data.archived ? "archived" : "restored", severity: "warning" });
    return { ok: true };
  });

export const deleteWorkspace = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; confirmName: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "workspace.delete");
    if ((data.confirmName ?? "").trim() !== (ctx.workspace["name"] as string)) {
      throw new Error("Digite o nome exato do workspace para confirmar a exclusão.");
    }
    const { count } = await supabase
      .from("ai_builder_projects").select("id", { count: "exact", head: true })
      .eq("workspace_id", data.workspaceId).is("deleted_at", null);
    if ((count ?? 0) > 0) {
      throw new Error("Mova ou exclua os projetos deste workspace antes de excluí-lo.");
    }
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "workspace", event: "deleted", severity: "critical" });
    const { error } = await supabase
      .from("nx_workspaces").update({ deleted_at: new Date().toISOString(), status: "deleted" })
      .eq("id", data.workspaceId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const transferWorkspace = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; toUserId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "workspace.transfer");
    const { data: mem } = await supabase
      .from("nx_ws_members").select("id").eq("workspace_id", data.workspaceId)
      .eq("user_id", data.toUserId).maybeSingle();
    if (!mem) throw new Error("O novo proprietário precisa ser membro do workspace.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("nx_workspaces").update({ owner_id: data.toUserId }).eq("id", data.workspaceId);
    await supabaseAdmin.from("nx_ws_members").update({ role: "admin" }).eq("id", mem.id);
    await supabaseAdmin.from("nx_ws_members").upsert(
      { workspace_id: data.workspaceId, user_id: context.userId, role: "admin" },
      { onConflict: "workspace_id,user_id" },
    );
    await logAudit({ workspaceId: data.workspaceId, actorId: context.userId, category: "workspace", event: "ownership.transferred", resourceId: data.toUserId, severity: "critical" });
    return { ok: true };
  });

/** Visão geral com números reais do workspace. */
export const workspaceOverview = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [projects, archived, trashed, members, invites, activity] = await Promise.all([
      supabase.from("ai_builder_projects").select("id", { count: "exact", head: true })
        .eq("workspace_id", ctx.workspaceId).is("deleted_at", null).eq("is_archived", false),
      supabase.from("ai_builder_projects").select("id", { count: "exact", head: true })
        .eq("workspace_id", ctx.workspaceId).is("deleted_at", null).eq("is_archived", true),
      supabase.from("ai_builder_projects").select("id", { count: "exact", head: true })
        .eq("workspace_id", ctx.workspaceId).not("deleted_at", "is", null),
      supabase.from("nx_ws_members").select("id", { count: "exact", head: true }).eq("workspace_id", ctx.workspaceId),
      supabase.from("nx_ws_invites").select("id", { count: "exact", head: true })
        .eq("workspace_id", ctx.workspaceId).eq("status", "pending"),
      supabase.from("nx_ws_activity")
        .select("id, action, target_label, result, created_at, actor_id")
        .eq("workspace_id", ctx.workspaceId).order("created_at", { ascending: false }).limit(8),
    ]);

    const { ensureWallet } = await import("@/lib/credit-engine/engine.server");
    const wallet = await ensureWallet(ctx.workspace["owner_id"] as string);

    const since = new Date(Date.now() - 30 * 86400_000).toISOString();
    const { data: ops } = await supabaseAdmin
      .from("credit_operations")
      .select("actual_cost, estimated_cost, status, created_at, project_id")
      .gte("created_at", since)
      .in("status", ["CONSUMED", "SUCCEEDED"]);
    const { data: wsProjects } = await supabase
      .from("ai_builder_projects").select("id").eq("workspace_id", ctx.workspaceId);
    const ids = new Set((wsProjects ?? []).map((p: any) => p.id));
    const consumed = (ops ?? [])
      .filter((o: any) => !o.project_id || ids.has(o.project_id))
      .reduce((s: number, o: any) => s + Number(o.actual_cost ?? o.estimated_cost ?? 0), 0);

    const { data: assets } = await supabaseAdmin
      .from("nexora_media_bank").select("id").limit(1);

    return {
      role: ctx.role,
      workspace: mapWs(ctx.workspace, ctx.role, context.userId),
      projects: { active: projects.count ?? 0, archived: archived.count ?? 0, trashed: trashed.count ?? 0 },
      team: { members: (members.count ?? 0) + 1, pendingInvites: invites.count ?? 0 },
      credits: {
        available: wallet.total, daily: wallet.free, purchased: wallet.purchased,
        reserved: wallet.reserved, plan: wallet.plan, unlimited: wallet.unlimited,
        nextResetAt: wallet.nextResetAt, consumed30d: consumed,
      },
      storage: { mediaBankAvailable: (assets ?? []).length > 0 },
      recentActivity: activity.data ?? [],
    };
  });

/** Saúde do workspace — apenas verificações reais. */
export const workspaceHealth = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const checks: { key: string; label: string; status: "healthy" | "attention" | "degraded" | "error" | "unknown"; detail: string }[] = [];

    // Banco
    const t0 = Date.now();
    const dbRes = await supabase.from("nx_workspaces").select("id").eq("id", ctx.workspaceId).maybeSingle();
    checks.push({
      key: "database", label: "Banco de dados",
      status: dbRes.error ? "error" : Date.now() - t0 > 1500 ? "attention" : "healthy",
      detail: dbRes.error ? dbRes.error.message : `Resposta em ${Date.now() - t0} ms`,
    });

    // Créditos
    try {
      const { ensureWallet } = await import("@/lib/credit-engine/engine.server");
      const w = await ensureWallet(ctx.workspace["owner_id"] as string);
      checks.push({
        key: "credits", label: "Créditos",
        status: w.unlimited || w.total > 0 ? "healthy" : "attention",
        detail: w.unlimited ? "Uso ilimitado" : `${w.total} créditos disponíveis`,
      });
    } catch (e) {
      checks.push({ key: "credits", label: "Créditos", status: "error", detail: (e as Error).message });
    }

    // IA (últimas chamadas reais)
    const { data: calls } = await supabaseAdmin
      .from("ai_gateway_calls").select("status, created_at")
      .order("created_at", { ascending: false }).limit(20);
    if (!calls || calls.length === 0) {
      checks.push({ key: "ai", label: "IA", status: "unknown", detail: "Sem chamadas recentes para avaliar" });
    } else {
      const fails = calls.filter((c: any) => String(c.status ?? "").toLowerCase().match(/error|fail/)).length;
      checks.push({
        key: "ai", label: "IA",
        status: fails === 0 ? "healthy" : fails > calls.length / 2 ? "degraded" : "attention",
        detail: `${calls.length - fails}/${calls.length} chamadas recentes com sucesso`,
      });
    }

    // Domínios do workspace
    const { data: projs } = await supabase
      .from("ai_builder_projects").select("id").eq("workspace_id", ctx.workspaceId);
    const projectIds = (projs ?? []).map((p: any) => p.id);
    if (projectIds.length === 0) {
      checks.push({ key: "domains", label: "Domínios", status: "unknown", detail: "Nenhum projeto no workspace" });
    } else {
      const { data: domains } = await supabaseAdmin
        .from("custom_domains").select("domain, status, ssl_status, health").in("project_id", projectIds);
      if (!domains || domains.length === 0) {
        checks.push({ key: "domains", label: "Domínios", status: "unknown", detail: "Nenhum domínio conectado" });
      } else {
        const bad = domains.filter((d: any) => d.status !== "active" || d.ssl_status !== "issued");
        checks.push({
          key: "domains", label: "Domínios",
          status: bad.length === 0 ? "healthy" : bad.length === domains.length ? "degraded" : "attention",
          detail: `${domains.length - bad.length}/${domains.length} domínios ativos com HTTPS`,
        });
      }
    }

    // Automações
    const { data: runs } = await supabase
      .from("nx_ws_automation_runs").select("status").eq("workspace_id", ctx.workspaceId)
      .order("created_at", { ascending: false }).limit(20);
    if (!runs || runs.length === 0) {
      checks.push({ key: "automations", label: "Automações", status: "unknown", detail: "Sem execuções registradas" });
    } else {
      const fails = runs.filter((r: any) => r.status !== "success").length;
      checks.push({
        key: "automations", label: "Automações",
        status: fails === 0 ? "healthy" : "attention",
        detail: `${runs.length - fails}/${runs.length} execuções com sucesso`,
      });
    }

    // Integrações (webhooks configurados)
    const { data: hooks } = await supabase
      .from("nx_ws_webhooks").select("enabled, last_status").eq("workspace_id", ctx.workspaceId);
    checks.push({
      key: "integrations", label: "Integrações",
      status: !hooks || hooks.length === 0 ? "unknown"
        : hooks.some((h: any) => h.enabled && h.last_status && h.last_status !== "200") ? "attention" : "healthy",
      detail: !hooks || hooks.length === 0 ? "Nenhuma integração configurada" : `${hooks.length} webhook(s) configurado(s)`,
    });

    const worst = checks.reduce((acc, c) => {
      const rank = { healthy: 0, unknown: 1, attention: 2, degraded: 3, error: 4 } as const;
      return rank[c.status] > rank[acc] ? c.status : acc;
    }, "healthy" as "healthy" | "attention" | "degraded" | "error" | "unknown");

    return { overall: worst, checks, checkedAt: new Date().toISOString() };
  });

/** Busca global dentro do workspace ativo. */
export const workspaceSearch = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; term: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const term = (data.term ?? "").trim();
    if (term.length < 2) return { projects: [], library: [], clients: [], activity: [] };
    const like = `%${term}%`;
    const [projects, library, clients, activity] = await Promise.all([
      supabase.from("ai_builder_projects").select("id, name, status, is_archived")
        .eq("workspace_id", ctx.workspaceId).is("deleted_at", null).ilike("name", like).limit(10),
      supabase.from("nx_ws_library").select("id, name, kind")
        .eq("workspace_id", ctx.workspaceId).ilike("name", like).limit(10),
      supabase.from("nx_ws_clients").select("id, name, company")
        .eq("workspace_id", ctx.workspaceId).ilike("name", like).limit(10),
      supabase.from("nx_ws_activity").select("id, action, target_label, created_at")
        .eq("workspace_id", ctx.workspaceId).ilike("action", like).limit(10),
    ]);
    return {
      projects: projects.data ?? [], library: library.data ?? [],
      clients: clients.data ?? [], activity: activity.data ?? [],
    };
  });

/** Exportação real dos dados do workspace (JSON). */
export const exportWorkspace = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "data.export");
    const [projects, members, library, clients, automations, audit] = await Promise.all([
      supabase.from("ai_builder_projects").select("id, name, status, category, tags, is_archived, created_at").eq("workspace_id", ctx.workspaceId),
      supabase.from("nx_ws_members").select("user_id, role, created_at").eq("workspace_id", ctx.workspaceId),
      supabase.from("nx_ws_library").select("kind, name, description, content").eq("workspace_id", ctx.workspaceId),
      supabase.from("nx_ws_clients").select("name, company, email, phone, status").eq("workspace_id", ctx.workspaceId),
      supabase.from("nx_ws_automations").select("name, trigger_type, action_type, enabled").eq("workspace_id", ctx.workspaceId),
      supabase.from("nx_ws_audit").select("category, event, outcome, created_at").eq("workspace_id", ctx.workspaceId).limit(500),
    ]);
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "data", event: "workspace.exported" });
    return {
      exportedAt: new Date().toISOString(),
      workspace: mapWs(ctx.workspace, ctx.role, context.userId),
      projects: projects.data ?? [], members: members.data ?? [], library: library.data ?? [],
      clients: clients.data ?? [], automations: automations.data ?? [], audit: audit.data ?? [],
    };
  });
