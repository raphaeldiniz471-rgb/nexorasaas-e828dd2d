import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { z } from "zod";

async function ensureOwner(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles").select("role").eq("user_id", userId).eq("role", "owner").maybeSingle();
  if (!data) throw new Error("OWNER_ONLY");
}

// Curated list of public tables — grouped for the owner console.
export const OWNER_DB_TABLES: { group: string; tables: string[] }[] = [
  {
    group: "Usuários & Segurança",
    tables: ["profiles", "user_roles", "user_suspensions", "user_api_keys", "security_events", "audit_logs", "owner_rate_limits"],
  },
  {
    group: "Cérebro Nexora",
    tables: ["nexora_brain_rules", "nexora_brain_history", "nexora_brain_ai_toggles", "nexora_rule_violations", "system_learning_patterns"],
  },
  {
    group: "Créditos & Planos",
    tables: ["nexora_credits", "nexora_credit_ledger", "nexora_credit_packages", "nexora_credit_purchases", "nexora_admin_actions", "plans"],
  },
  {
    group: "CRM",
    tables: ["crm_clients", "crm_projects", "crm_payments", "crm_activities"],
  },
  {
    group: "AI Builder & Sites",
    tables: ["ai_builder_projects", "ai_builder_versions", "ai_builder_messages", "ai_builder_memory", "builder_pages", "page_components", "published_sites", "generated_sites", "custom_domains", "site_leads"],
  },
  {
    group: "Design System",
    tables: ["nexora_design_components", "nexora_design_component_versions", "nexora_design_references", "nexora_design_system_official", "nexora_design_usage", "design_references"],
  },
  {
    group: "Criativos",
    tables: ["nexora_creative_jobs", "nexora_creative_references"],
  },
  {
    group: "WhatsApp",
    tables: ["wa_config", "wa_templates", "wa_queue", "wa_message_log"],
  },
  {
    group: "Mensagens Internas",
    tables: ["nx_conversations", "nx_messages", "nx_typing"],
  },
  {
    group: "Pagamentos & Financeiro",
    tables: ["payment_gateways", "payment_links", "payment_sales", "payment_subscriptions", "payment_webhook_events", "bank_connections", "transactions"],
  },
  {
    group: "Integrações",
    tables: ["ads_connections", "ads_oauth_states", "connector_logs", "ai_gateway_calls"],
  },
  {
    group: "Agenda & Módulos",
    tables: ["appointments", "calendar_feeds", "modules", "complementary_videos", "resource_items", "favorites", "landing_leads", "projects", "teams", "team_members"],
  },
  {
    group: "Saúde Nexora",
    tables: ["nexora_health_modules", "nexora_health_errors", "nexora_health_backups", "nexora_health_fix_log"],
  },
  {
    group: "Sistema Blueprint",
    tables: ["system_entities", "system_flows", "system_records", "system_states", "system_roles", "system_permissions", "system_specs"],
  },
];

const ALL_TABLES = new Set(OWNER_DB_TABLES.flatMap(g => g.tables));
function assertTable(t: string) {
  if (!ALL_TABLES.has(t)) throw new Error("TABLE_NOT_ALLOWED");
}

export const ownerDbCatalog = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const results = await Promise.all(
      OWNER_DB_TABLES.flatMap(g => g.tables).map(async (t) => {
        const { count } = await supabaseAdmin.from(t as any).select("*", { count: "exact", head: true });
        return [t, count ?? 0] as const;
      })
    );
    const counts = Object.fromEntries(results);
    return { groups: OWNER_DB_TABLES, counts };
  });

export const ownerDbListRows = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d) =>
    z.object({
      table: z.string(),
      limit: z.number().int().min(1).max(200).default(50),
      offset: z.number().int().min(0).default(0),
      search: z.string().optional(),
      searchColumn: z.string().optional(),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    assertTable(data.table);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin.from(data.table as any).select("*", { count: "exact" });
    if (data.search && data.searchColumn) {
      q = q.ilike(data.searchColumn, `%${data.search}%`);
    }
    // Prefer created_at desc when available; fallback ordering handled by PostgREST.
    q = q.order("created_at", { ascending: false, nullsFirst: false }).range(data.offset, data.offset + data.limit - 1);
    const { data: rows, count, error } = await q;
    if (error) {
      // Retry without ordering (table may not have created_at)
      const alt = await supabaseAdmin.from(data.table as any).select("*", { count: "exact" }).range(data.offset, data.offset + data.limit - 1);
      if (alt.error) throw new Error(alt.error.message);
      return { rows: alt.data ?? [], count: alt.count ?? 0, columns: Object.keys(alt.data?.[0] ?? {}) };
    }
    return { rows: rows ?? [], count: count ?? 0, columns: Object.keys(rows?.[0] ?? {}) };
  });

export const ownerDbUpdateRow = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d) =>
    z.object({
      table: z.string(),
      id: z.union([z.string(), z.number()]),
      idColumn: z.string().default("id"),
      patch: z.record(z.string(), z.any()),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    assertTable(data.table);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from(data.table as any).update(data.patch).eq(data.idColumn, data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const ownerDbInsertRow = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d) =>
    z.object({
      table: z.string(),
      values: z.record(z.string(), z.any()),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    assertTable(data.table);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from(data.table as any).insert(data.values).select().maybeSingle();
    if (error) throw new Error(error.message);
    return { ok: true, row };
  });

export const ownerDbDeleteRow = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d) =>
    z.object({
      table: z.string(),
      id: z.union([z.string(), z.number()]),
      idColumn: z.string().default("id"),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    assertTable(data.table);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from(data.table as any).delete().eq(data.idColumn, data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
