import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { assertCapability, loadWorkspaceContext, logActivity, logAudit } from "./workspace.server";

async function projectIdsOf(supabase: any, workspaceId: string) {
  const { data } = await supabase
    .from("ai_builder_projects").select("id,name").eq("workspace_id", workspaceId);
  return new Map<string, string>((data ?? []).map((p: any) => [p.id, p.name]));
}

/** Créditos + Uso & Custos: sempre pelo Credit Engine central (nunca cálculo paralelo). */
export const workspaceCredits = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; days?: number }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "credits.view");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { ensureWallet } = await import("@/lib/credit-engine/engine.server");

    const ownerId = ctx.workspace["owner_id"] as string;
    const wallet = await ensureWallet(ownerId);
    const days = Math.min(Math.max(data.days ?? 30, 1), 180);
    const since = new Date(Date.now() - days * 86400_000).toISOString();
    const projects = await projectIdsOf(supabase, ctx.workspaceId);

    const { data: ledger } = await supabaseAdmin
      .from("nexora_credit_ledger")
      .select("id,user_id,delta,kind,entry_type,description,project_id,created_at,balance_before,balance_after,operation_id,reason,free_delta,purchased_delta")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1000);

    const rows = (ledger ?? []).filter((r: any) => !r.project_id || projects.has(r.project_id));
    const consumeRows = rows.filter((r: any) => r.entry_type === "CONSUME");
    const consumed = consumeRows.reduce((s: number, r: any) => s + Math.abs(Number(r.delta ?? 0)), 0);
    const refunded = rows
      .filter((r: any) => r.entry_type === "REFUND" || r.entry_type === "RELEASE")
      .reduce((s: number, r: any) => s + Math.abs(Number(r.delta ?? 0)), 0);

    const byBucket = (key: (r: any) => string) => {
      const m = new Map<string, number>();
      for (const r of consumeRows) {
        const k = key(r);
        m.set(k, (m.get(k) ?? 0) + Math.abs(Number(r.delta ?? 0)));
      }
      return [...m.entries()].map(([label, credits]) => ({ label, credits })).sort((a, b) => b.credits - a.credits);
    };

    const byDayMap = new Map<string, number>();
    for (const r of consumeRows) {
      const d = String(r.created_at).slice(0, 10);
      byDayMap.set(d, (byDayMap.get(d) ?? 0) + Math.abs(Number(r.delta ?? 0)));
    }

    return {
      role: ctx.role,
      wallet: {
        free: wallet.free, purchased: wallet.purchased, reserved: wallet.reserved,
        total: wallet.total, plan: wallet.plan, unlimited: wallet.unlimited,
        nextResetAt: wallet.nextResetAt,
      },
      period: { days, consumed, refunded, operations: consumeRows.length },
      byOperation: byBucket((r) => String(r.kind ?? r.reason ?? "operação")),
      byProject: byBucket((r) => (r.project_id ? projects.get(r.project_id) ?? "projeto removido" : "sem projeto")),
      byMember: byBucket((r) => String(r.user_id)),
      byDay: [...byDayMap.entries()].map(([day, credits]) => ({ day, credits })).sort((a, b) => a.day.localeCompare(b.day)),
      history: rows.slice(0, 120).map((r: any) => ({
        id: r.id, at: r.created_at, entryType: r.entry_type, kind: r.kind,
        description: r.description, delta: Number(r.delta ?? 0),
        balanceBefore: r.balance_before, balanceAfter: r.balance_after,
        projectName: r.project_id ? projects.get(r.project_id) ?? null : null,
        operationId: r.operation_id, userId: r.user_id,
        freeDelta: r.free_delta, purchasedDelta: r.purchased_delta,
      })),
    };
  });

/** IA & Conhecimento do workspace (instruções permanentes usadas pelo IA Builder). */
export const workspaceKnowledge = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const { data: row } = await supabase
      .from("nx_ws_knowledge").select("*").eq("workspace_id", ctx.workspaceId).maybeSingle();
    return { role: ctx.role, knowledge: row ?? null };
  });

export const updateWorkspaceKnowledge = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: {
    workspaceId: string; brandName?: string | null; tone?: string | null; audience?: string | null;
    products?: string | null; services?: string | null; rules?: string | null;
    permanentInstructions?: string | null; colors?: unknown; typography?: unknown;
  }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "knowledge.update");
    const patch: Record<string, unknown> = { workspace_id: ctx.workspaceId, updated_at: new Date().toISOString() };
    const map: Record<string, string> = {
      brandName: "brand_name", tone: "tone", audience: "audience", products: "products",
      services: "services", rules: "rules", permanentInstructions: "permanent_instructions",
      colors: "colors", typography: "typography",
    };
    for (const [k, col] of Object.entries(map)) {
      if ((data as any)[k] !== undefined) patch[col] = (data as any)[k];
    }
    const { data: row, error } = await supabase
      .from("nx_ws_knowledge").upsert(patch, { onConflict: "workspace_id" }).select("*").single();
    if (error) throw new Error(error.message);
    await logActivity({ workspaceId: ctx.workspaceId, actorId: context.userId, action: "knowledge.updated", targetType: "knowledge" });
    return row;
  });

/** Arquivos: mídia realmente referenciada pelos projetos do workspace + itens da biblioteca. */
export const workspaceFiles = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const { data: projects } = await supabase
      .from("ai_builder_projects")
      .select("id,name,cover_image_url,updated_at")
      .eq("workspace_id", ctx.workspaceId).is("deleted_at", null)
      .not("cover_image_url", "is", null);
    const { data: library } = await supabase
      .from("nx_ws_library").select("id,name,kind,content,created_at")
      .eq("workspace_id", ctx.workspaceId).eq("kind", "asset").order("created_at", { ascending: false });
    return {
      role: ctx.role,
      covers: (projects ?? []).map((p: any) => ({
        id: p.id, name: p.name, url: p.cover_image_url, updatedAt: p.updated_at,
      })),
      assets: library ?? [],
    };
  });

/** Biblioteca (blocos, paletas, textos, ativos reutilizáveis). */
export const listWorkspaceLibrary = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const { data: rows } = await supabase
      .from("nx_ws_library").select("*").eq("workspace_id", ctx.workspaceId)
      .order("created_at", { ascending: false }).limit(300);
    return { role: ctx.role, items: rows ?? [] };
  });

export const saveWorkspaceLibraryItem = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: {
    workspaceId: string; id?: string; name: string; kind: string;
    content?: unknown; shared?: boolean;
  }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "library.manage");
    const name = data.name.trim();
    if (!name) throw new Error("Informe um nome.");
    const payload: Record<string, unknown> = {
      workspace_id: ctx.workspaceId, name, kind: data.kind,
      content: data.content ?? {}, shared: data.shared ?? false, created_by: context.userId,
    };
    if (data.id) payload["id"] = data.id;
    const { data: row, error } = await supabase.from("nx_ws_library").upsert(payload).select("*").single();
    if (error) throw new Error(error.message);
    await logActivity({ workspaceId: ctx.workspaceId, actorId: context.userId, action: data.id ? "library.updated" : "library.created", targetType: "library", targetId: row.id, targetLabel: name });
    return row;
  });

export const deleteWorkspaceLibraryItem = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; id: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "library.manage");
    const { error } = await supabase.from("nx_ws_library").delete()
      .eq("id", data.id).eq("workspace_id", ctx.workspaceId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Clientes do workspace (agências). */
export const listWorkspaceClients = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const { data: rows } = await supabase
      .from("nx_ws_clients").select("*").eq("workspace_id", ctx.workspaceId).order("created_at", { ascending: false });
    return { role: ctx.role, clients: rows ?? [] };
  });

export const saveWorkspaceClient = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: {
    workspaceId: string; id?: string; name: string; email?: string | null;
    phone?: string | null; company?: string | null; notes?: string | null; status?: string;
  }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "client.manage");
    const name = data.name.trim();
    if (!name) throw new Error("Informe o nome do cliente.");
    const payload: Record<string, unknown> = {
      workspace_id: ctx.workspaceId, name, email: data.email ?? null, phone: data.phone ?? null,
      company: data.company ?? null, notes: data.notes ?? null, status: data.status ?? "active",
    };
    if (data.id) payload["id"] = data.id;
    const { data: row, error } = await supabase.from("nx_ws_clients").upsert(payload).select("*").single();
    if (error) throw new Error(error.message);
    await logActivity({ workspaceId: ctx.workspaceId, actorId: context.userId, action: data.id ? "client.updated" : "client.created", targetType: "client", targetId: row.id, targetLabel: name });
    return row;
  });

export const deleteWorkspaceClient = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; id: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "client.manage");
    const { error } = await supabase.from("nx_ws_clients").delete()
      .eq("id", data.id).eq("workspace_id", ctx.workspaceId);
    if (error) throw new Error(error.message);
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "client", event: "deleted", resourceId: data.id, severity: "warning" });
    return { ok: true };
  });
