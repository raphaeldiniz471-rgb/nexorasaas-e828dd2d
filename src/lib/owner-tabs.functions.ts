import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

async function ensureOwner(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles").select("role").eq("user_id", userId).eq("role", "owner").maybeSingle();
  if (!data) throw new Error("OWNER_ONLY");
}

export const ownerChatbotData = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    const [configs, templates, queue, log] = await Promise.all([
      supabaseAdmin.from("wa_config").select("provider_type, is_active, sender_number, company_name, last_sync_at, last_error, updated_at"),
      supabaseAdmin.from("wa_templates").select("id, name, category, is_active, updated_at").order("updated_at", { ascending: false }).limit(50),
      supabaseAdmin.from("wa_queue").select("id, status", { count: "exact", head: false }),
      supabaseAdmin.from("wa_message_log").select("id, direction, status, created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(500),
    ]);
    const c = configs.data ?? [];
    const l = log.data ?? [];
    const q = queue.data ?? [];
    return {
      totalConfigs: c.length,
      activeConfigs: c.filter((x: any) => x.is_active).length,
      providers: c.reduce((acc: Record<string, number>, x: any) => { acc[x.provider_type] = (acc[x.provider_type] ?? 0) + 1; return acc; }, {}),
      templates: templates.data ?? [],
      activeTemplates: (templates.data ?? []).filter((t: any) => t.is_active).length,
      queueTotal: q.length,
      queuePending: q.filter((x: any) => x.status === "pending" || x.status === "queued").length,
      messages7d: l.length,
      msgSent: l.filter((x: any) => x.direction === "outbound").length,
      msgReceived: l.filter((x: any) => x.direction === "inbound").length,
      msgFailed: l.filter((x: any) => x.status === "failed" || x.status === "error").length,
      lastErrors: c.filter((x: any) => x.last_error).map((x: any) => ({ provider: x.provider_type, error: x.last_error, at: x.updated_at })).slice(0, 10),
    };
  });

export const ownerMessagesData = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [convs, recentMsgs] = await Promise.all([
      supabaseAdmin.from("nx_conversations").select("id, status, unread_for_admin, unread_for_user, last_message_at, last_message_preview, ai_enabled").order("last_message_at", { ascending: false }).limit(50),
      supabaseAdmin.from("nx_messages").select("id, conversation_id, sender_role, body, attachment_name, created_at").order("created_at", { ascending: false }).limit(30),
    ]);
    const c = convs.data ?? [];
    return {
      totalConversations: c.length,
      open: c.filter((x: any) => x.status === "open").length,
      inProgress: c.filter((x: any) => x.status === "in_progress").length,
      resolved: c.filter((x: any) => x.status === "resolved").length,
      unreadAdmin: c.reduce((s: number, x: any) => s + (x.unread_for_admin ?? 0), 0),
      aiEnabled: c.filter((x: any) => x.ai_enabled).length,
      conversations: c.slice(0, 20),
      recentMessages: recentMsgs.data ?? [],
    };
  });

export const ownerCrmData = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [clients, projects, payments, activities] = await Promise.all([
      supabaseAdmin.from("crm_clients").select("id, full_name, status, company, last_activity_at, created_at").order("last_activity_at", { ascending: false }),
      supabaseAdmin.from("crm_projects").select("id, name, status, due_date, client_id, created_at").order("created_at", { ascending: false }),
      supabaseAdmin.from("crm_payments").select("id, amount_paid, amount_total, status, created_at").order("created_at", { ascending: false }),
      supabaseAdmin.from("crm_activities").select("id, type, title, created_at").order("created_at", { ascending: false }).limit(30),
    ]);
    const cl = clients.data ?? [];
    const pr = projects.data ?? [];
    const pa = payments.data ?? [];
    const paid = pa.reduce((s: number, x: any) => s + Number(x.amount_paid ?? 0), 0);
    const totalDue = pa.reduce((s: number, x: any) => s + Number(x.amount_total ?? 0), 0);
    return {
      totalClients: cl.length,
      leads: cl.filter((x: any) => x.status === "lead").length,
      active: cl.filter((x: any) => x.status === "active").length,
      totalProjects: pr.length,
      projectsOpen: pr.filter((x: any) => x.status !== "done" && x.status !== "canceled").length,
      totalPayments: pa.length,
      paidTotal: Number(paid.toFixed(2)),
      dueTotal: Number(totalDue.toFixed(2)),
      recentClients: cl.slice(0, 10),
      recentProjects: pr.slice(0, 10),
      recentActivities: activities.data ?? [],
    };
  });

export const ownerBackupsData = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("nexora_health_backups")
      .select("id, scope, note, restored_at, created_at, error_id")
      .order("created_at", { ascending: false })
      .limit(100);
    const b = data ?? [];
    return {
      total: b.length,
      restored: b.filter((x: any) => x.restored_at).length,
      manual: b.filter((x: any) => x.scope === "manual").length,
      auto: b.filter((x: any) => x.scope !== "manual").length,
      list: b,
    };
  });
