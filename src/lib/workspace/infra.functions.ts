import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { assertCapability, loadWorkspaceContext, logActivity, logAudit } from "./workspace.server";

/** Domínios ligados aos projetos do workspace (dados reais de custom_domains). */
export const workspaceDomains = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const { data: projects } = await supabase
      .from("ai_builder_projects").select("id,name").eq("workspace_id", ctx.workspaceId).is("deleted_at", null);
    const names = new Map<string, string>((projects ?? []).map((p: any) => [p.id, p.name]));
    const ids = [...names.keys()];
    let domains: any[] = [];
    if (ids.length) {
      const { data: rows } = await supabase
        .from("custom_domains")
        .select("id,domain,status,kind,is_primary,ssl_status,health,project_id,verified_at,expires_at,created_at")
        .in("project_id", ids).order("created_at", { ascending: false });
      domains = (rows ?? []).map((r: any) => ({ ...r, projectName: names.get(r.project_id) ?? null }));
    }
    return {
      role: ctx.role,
      projects: projects ?? [],
      domains,
      summary: {
        total: domains.length,
        active: domains.filter((d: any) => d.status === "active").length,
        pending: domains.filter((d: any) => d.status !== "active").length,
      },
    };
  });

/** Integrações: chaves de API do dono do workspace + webhooks do workspace. */
export const workspaceIntegrations = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "integration.manage");
    const { data: webhooks } = await supabase
      .from("nx_ws_webhooks").select("id,name,url,events,enabled,last_status,last_called_at,created_at")
      .eq("workspace_id", ctx.workspaceId).order("created_at", { ascending: false });
    const { data: keys } = await supabase
      .from("nexora_public_api_keys").select("id,name,key_prefix,last4,status,plan,rate_limit_per_min,last_used_at,expires_at,created_at")
      .eq("user_id", ctx.workspace["owner_id"]).order("created_at", { ascending: false });
    return { role: ctx.role, webhooks: webhooks ?? [], apiKeys: keys ?? [] };
  });

export const saveWorkspaceWebhook = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: {
    workspaceId: string; id?: string; name: string; url: string; events: string[]; enabled?: boolean;
  }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "integration.manage");
    const name = data.name.trim();
    const url = data.url.trim();
    if (!name) throw new Error("Informe um nome.");
    if (!/^https:\/\/.+/.test(url)) throw new Error("A URL precisa começar com https://");
    const payload: Record<string, unknown> = {
      workspace_id: ctx.workspaceId, name, url, events: data.events ?? [],
      enabled: data.enabled ?? true, created_by: context.userId,
    };
    if (data.id) payload["id"] = data.id;
    const { data: row, error } = await supabase.from("nx_ws_webhooks").upsert(payload)
      .select("id,name,url,events,enabled,last_status,last_called_at,created_at").single();
    if (error) throw new Error(error.message);
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "integrations", event: data.id ? "webhook.updated" : "webhook.created", resourceId: row.id });
    return row;
  });

export const deleteWorkspaceWebhook = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; id: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "integration.manage");
    const { error } = await supabase.from("nx_ws_webhooks").delete()
      .eq("id", data.id).eq("workspace_id", ctx.workspaceId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const testWorkspaceWebhook = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; id: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "integration.manage");
    const { data: hook } = await supabase
      .from("nx_ws_webhooks").select("id,url,secret").eq("id", data.id).eq("workspace_id", ctx.workspaceId).maybeSingle();
    if (!hook) throw new Error("Integração não encontrada.");
    let status = 0;
    let message = "";
    try {
      const res = await fetch(hook.url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-nexora-event": "workspace.test" },
        body: JSON.stringify({ event: "workspace.test", workspaceId: ctx.workspaceId, at: new Date().toISOString() }),
      });
      status = res.status;
      message = res.ok ? "Entrega confirmada." : `Destino respondeu ${res.status}.`;
    } catch (e) {
      message = e instanceof Error ? `Falha ao entregar: ${e.message}` : "Falha ao entregar.";
    }
    await supabase.from("nx_ws_webhooks")
      .update({ last_status: status || null, last_called_at: new Date().toISOString() })
      .eq("id", hook.id);
    return { ok: status >= 200 && status < 300, status, message };
  });

/** Automações reais (gatilho + ação persistidos, execuções registradas). */
export const listWorkspaceAutomations = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const { data: rows } = await supabase
      .from("nx_ws_automations").select("*").eq("workspace_id", ctx.workspaceId)
      .order("created_at", { ascending: false });
    const { data: runs } = await supabase
      .from("nx_ws_automation_runs").select("*").eq("workspace_id", ctx.workspaceId)
      .order("created_at", { ascending: false }).limit(50);
    return { role: ctx.role, automations: rows ?? [], runs: runs ?? [] };
  });

export const saveWorkspaceAutomation = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: {
    workspaceId: string; id?: string; name: string; triggerType: string;
    actionType: string; config?: unknown; enabled?: boolean;
  }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "automation.manage");
    const name = data.name.trim();
    if (!name) throw new Error("Informe um nome para a automação.");
    const payload: Record<string, unknown> = {
      workspace_id: ctx.workspaceId, name, trigger_type: data.triggerType,
      action_type: data.actionType, config: data.config ?? {},
      enabled: data.enabled ?? true, created_by: context.userId,
    };
    if (data.id) payload["id"] = data.id;
    const { data: row, error } = await supabase.from("nx_ws_automations").upsert(payload).select("*").single();
    if (error) throw new Error(error.message);
    await logActivity({ workspaceId: ctx.workspaceId, actorId: context.userId, action: data.id ? "automation.updated" : "automation.created", targetType: "automation", targetId: row.id, targetLabel: name });
    return row;
  });

export const deleteWorkspaceAutomation = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; id: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "automation.manage");
    const { error } = await supabase.from("nx_ws_automations").delete()
      .eq("id", data.id).eq("workspace_id", ctx.workspaceId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Execução manual: registra a execução real e o resultado. */
export const runWorkspaceAutomation = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; id: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "automation.manage");
    const { data: automation } = await supabase
      .from("nx_ws_automations").select("*").eq("id", data.id).eq("workspace_id", ctx.workspaceId).maybeSingle();
    if (!automation) throw new Error("Automação não encontrada.");
    if (!automation.enabled) throw new Error("Ative a automação antes de executar.");

    let status = "succeeded";
    let detail = "";
    try {
      if (automation.action_type === "notify_team") {
        const { data: members } = await supabase
          .from("nx_ws_members").select("user_id").eq("workspace_id", ctx.workspaceId);
        const targets = new Set<string>([ctx.workspace["owner_id"] as string, ...(members ?? []).map((m: any) => m.user_id)]);
        const rows = [...targets].map((userId) => ({
          workspace_id: ctx.workspaceId, user_id: userId, category: "automation",
          title: automation.name, body: (automation.config as any)?.message ?? null,
        }));
        const { error } = await supabase.from("nx_ws_notifications").insert(rows);
        if (error) throw new Error(error.message);
        detail = `Aviso enviado para ${rows.length} pessoa(s).`;
      } else if (automation.action_type === "call_webhook") {
        const url = (automation.config as any)?.url as string | undefined;
        if (!url) throw new Error("Configure a URL de destino.");
        const res = await fetch(url, {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ automation: automation.name, workspaceId: ctx.workspaceId, at: new Date().toISOString() }),
        });
        if (!res.ok) throw new Error(`Destino respondeu ${res.status}.`);
        detail = "Destino respondeu com sucesso.";
      } else {
        throw new Error("Esta ação ainda não pode ser executada manualmente.");
      }
    } catch (e) {
      status = "failed";
      detail = e instanceof Error ? e.message : "Falha desconhecida.";
    }

    await supabase.from("nx_ws_automation_runs").insert({
      workspace_id: ctx.workspaceId, automation_id: automation.id,
      status, detail, triggered_by: context.userId,
    });
    await supabase.from("nx_ws_automations")
      .update({ last_run_at: new Date().toISOString() }).eq("id", automation.id);
    if (status === "failed") throw new Error(detail);
    return { ok: true, detail };
  });

/** Segurança: eventos críticos reais + estado do acesso. */
export const workspaceSecurity = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "audit.view");
    const { data: critical } = await supabase
      .from("nx_ws_audit").select("*").eq("workspace_id", ctx.workspaceId)
      .in("severity", ["warning", "critical"])
      .order("created_at", { ascending: false }).limit(60);
    const { data: shares } = await supabase
      .from("nx_ws_shares").select("id,resource_id,expires_at,created_at")
      .eq("workspace_id", ctx.workspaceId).is("revoked_at", null);
    const { data: invites } = await supabase
      .from("nx_ws_invites").select("id,email,role,expires_at")
      .eq("workspace_id", ctx.workspaceId).eq("status", "pending");
    const { data: admins } = await supabase
      .from("nx_ws_members").select("user_id,role").eq("workspace_id", ctx.workspaceId).in("role", ["admin"]);
    return {
      role: ctx.role,
      events: critical ?? [],
      openShares: shares ?? [],
      pendingInvites: invites ?? [],
      adminCount: (admins ?? []).length + 1,
    };
  });

/** Relatórios reais: consolidado de projetos, publicações, equipe e créditos. */
export const workspaceReports = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; days?: number }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const days = Math.min(Math.max(data.days ?? 30, 1), 180);
    const since = new Date(Date.now() - days * 86400_000).toISOString();
    const { data: projects } = await supabase
      .from("ai_builder_projects")
      .select("id,name,created_at,published_at,is_archived,deleted_at,updated_at")
      .eq("workspace_id", ctx.workspaceId);
    const all = projects ?? [];
    const { data: activity } = await supabase
      .from("nx_ws_activity").select("action,created_at")
      .eq("workspace_id", ctx.workspaceId).gte("created_at", since);
    const actions = new Map<string, number>();
    for (const a of activity ?? []) actions.set(a.action, (actions.get(a.action) ?? 0) + 1);
    return {
      role: ctx.role,
      period: { days, since },
      projects: {
        total: all.filter((p: any) => !p.deleted_at).length,
        created: all.filter((p: any) => p.created_at >= since).length,
        published: all.filter((p: any) => p.published_at && p.published_at >= since).length,
        archived: all.filter((p: any) => p.is_archived && !p.deleted_at).length,
        trashed: all.filter((p: any) => p.deleted_at).length,
      },
      activityByAction: [...actions.entries()].map(([action, count]) => ({ action, count })).sort((a, b) => b.count - a.count),
    };
  });
