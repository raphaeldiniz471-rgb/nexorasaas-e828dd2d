/**
 * NEXORA — EDIT ORCHESTRATOR BRAIN
 *
 * Cérebro especialista para edição de projetos existentes.
 * Fluxo: Entender → Localizar → Planejar → Executar → Validar → Registrar.
 *
 * Fonte única: builder_pages + page_components (JSONB).
 * Execução automática (sem confirmação). Registro em audit_logs.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { nexoraCore } from "@/lib/nexora-core.server";

const BRAIN_NAME = "NexoraEditOrchestratorBrain";
const FLOW = "editor.orchestrate";

type Json = Record<string, unknown>;
type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

const actionSchema = z.object({
  actions: z.array(
    z.object({
      op: z.enum([
        "update_component",
        "add_component",
        "remove_component",
        "reorder_component",
        "update_page",
      ]),
      pageId: z.string().nullable(),
      componentId: z.string().nullable(),
      type: z.string().nullable(),
      content: z.unknown().nullable(),
      styles: z.unknown().nullable(),
      orderIndex: z.number().nullable(),
      pageFields: z.unknown().nullable(),
      reason: z.string(),
    }),
  ),
  summary: z.string(),
  intent: z.string(),
});

type PlanAction = z.infer<typeof actionSchema>["actions"][number];

// ---------- Loader de contexto (compacto p/ o modelo) ----------
async function loadProjectSnapshot(supabase: any, projectId: string, userId: string) {
  const { data: pages } = await supabase
    .from("builder_pages")
    .select("id,slug,title,status,order_index,meta")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("order_index", { ascending: true });

  const pageIds = (pages ?? []).map((p: any) => p.id);
  let components: any[] = [];
  if (pageIds.length) {
    const { data } = await supabase
      .from("page_components")
      .select("id,page_id,type,content,styles,order_index")
      .in("page_id", pageIds)
      .order("order_index", { ascending: true });
    components = data ?? [];
  }
  return { pages: pages ?? [], components };
}

function compactSnapshot(snap: { pages: any[]; components: any[] }) {
  const byPage = new Map<string, any[]>();
  for (const c of snap.components) {
    const arr = byPage.get(c.page_id) ?? [];
    arr.push({
      id: c.id,
      type: c.type,
      order: c.order_index,
      contentKeys: Object.keys(c.content ?? {}).slice(0, 12),
      contentSample: JSON.stringify(c.content ?? {}).slice(0, 400),
    });
    byPage.set(c.page_id, arr);
  }
  return snap.pages.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    status: p.status,
    order: p.order_index,
    components: byPage.get(p.id) ?? [],
  }));
}

// ---------- Planejador (LLM com schema estrito) ----------
async function planActions(args: {
  prompt: string;
  snapshot: ReturnType<typeof compactSnapshot>;
  userId: string;
  projectId: string;
}) {
  const system = `Você é o Nexora Edit Orchestrator Brain. Recebe o projeto atual (páginas + componentes) e um pedido do usuário em português.
Responda APENAS com JSON no schema fornecido. Nunca devolva texto explicativo.
Regras:
- Sempre produza pelo menos 1 ação quando o pedido for uma alteração. Se for pergunta pura, deixe actions vazio e explique em summary.
- Use IDs REAIS do snapshot em pageId/componentId.
- op:
  - update_component → precisa componentId; envie apenas content/styles a alterar (merge parcial).
  - add_component → precisa pageId, type, content, orderIndex.
  - remove_component → precisa componentId.
  - reorder_component → precisa componentId e orderIndex.
  - update_page → precisa pageId e pageFields ({title?, slug?, status?, meta?}).
- Preserve a arquitetura Marketing → Auth → Product. Nunca remova landing/auth/dashboard.
- Faça o MENOR conjunto de ações possível para atender o pedido.`;

  const userMsg = `PROJETO (snapshot compacto):\n${JSON.stringify(args.snapshot).slice(0, 14000)}\n\nPEDIDO:\n${args.prompt}`;

  const { output } = await nexoraCore.plan({
    schema: actionSchema,
    system,
    prompt: userMsg,
    task: "medium",
    flow: FLOW,
    brainName: BRAIN_NAME,
    userId: args.userId,
    projectId: args.projectId,
    rateLimit: false,
  });
  return output as z.infer<typeof actionSchema>;
}

// ---------- Executor (Project Mutation Engine) ----------
function mergeJson(base: any, patch: any): any {
  if (patch == null || typeof patch !== "object" || Array.isArray(patch)) return patch;
  const out = { ...(base && typeof base === "object" ? base : {}) };
  for (const [k, v] of Object.entries(patch)) {
    out[k] = v && typeof v === "object" && !Array.isArray(v) ? mergeJson(out[k], v) : v;
  }
  return out;
}

async function executeAction(
  supabase: any,
  userId: string,
  projectId: string,
  a: PlanAction,
): Promise<{ ok: boolean; entity: string; entityId: string | null; before: Json | null; after: Json | null; error?: string }> {
  try {
    if (a.op === "update_component" && a.componentId) {
      const { data: prev } = await supabase
        .from("page_components")
        .select("id,content,styles,order_index,type,page_id")
        .eq("id", a.componentId)
        .eq("user_id", userId)
        .maybeSingle();
      if (!prev) return { ok: false, entity: "page_components", entityId: a.componentId, before: null, after: null, error: "not_found" };
      const nextContent = a.content == null ? prev.content : mergeJson(prev.content, a.content);
      const nextStyles = a.styles == null ? prev.styles : mergeJson(prev.styles, a.styles);
      const patch: any = { content: nextContent, styles: nextStyles };
      if (typeof a.orderIndex === "number") patch.order_index = a.orderIndex;
      const { data: updated, error } = await supabase
        .from("page_components")
        .update(patch)
        .eq("id", a.componentId)
        .eq("user_id", userId)
        .select("id,content,styles,order_index,type,page_id")
        .single();
      if (error) throw error;
      return { ok: true, entity: "page_components", entityId: a.componentId, before: prev as Json, after: updated as Json };
    }

    if (a.op === "add_component" && a.pageId && a.type) {
      const { data: created, error } = await supabase
        .from("page_components")
        .insert({
          page_id: a.pageId,
          user_id: userId,
          type: a.type,
          content: (a.content ?? {}) as any,
          styles: (a.styles ?? {}) as any,
          order_index: typeof a.orderIndex === "number" ? a.orderIndex : 999,
        })
        .select("id,content,styles,order_index,type,page_id")
        .single();
      if (error) throw error;
      return { ok: true, entity: "page_components", entityId: created.id, before: null, after: created as Json };
    }

    if (a.op === "remove_component" && a.componentId) {
      const { data: prev } = await supabase
        .from("page_components").select("*").eq("id", a.componentId).eq("user_id", userId).maybeSingle();
      if (!prev) return { ok: false, entity: "page_components", entityId: a.componentId, before: null, after: null, error: "not_found" };
      const { error } = await supabase.from("page_components").delete().eq("id", a.componentId).eq("user_id", userId);
      if (error) throw error;
      return { ok: true, entity: "page_components", entityId: a.componentId, before: prev as Json, after: null };
    }

    if (a.op === "reorder_component" && a.componentId && typeof a.orderIndex === "number") {
      const { data: prev } = await supabase
        .from("page_components").select("id,order_index").eq("id", a.componentId).eq("user_id", userId).maybeSingle();
      if (!prev) return { ok: false, entity: "page_components", entityId: a.componentId, before: null, after: null, error: "not_found" };
      const { data: updated, error } = await supabase
        .from("page_components").update({ order_index: a.orderIndex }).eq("id", a.componentId).eq("user_id", userId)
        .select("id,order_index").single();
      if (error) throw error;
      return { ok: true, entity: "page_components", entityId: a.componentId, before: prev as Json, after: updated as Json };
    }

    if (a.op === "update_page" && a.pageId && a.pageFields && typeof a.pageFields === "object") {
      const allowed = ["title", "slug", "status", "meta", "order_index"] as const;
      const patch: any = {};
      for (const k of allowed) {
        const v = (a.pageFields as any)[k] ?? (a.pageFields as any)[k === "order_index" ? "orderIndex" : k];
        if (v !== undefined) patch[k] = v;
      }
      if (!Object.keys(patch).length) return { ok: false, entity: "builder_pages", entityId: a.pageId, before: null, after: null, error: "empty_patch" };
      const { data: prev } = await supabase.from("builder_pages").select("*").eq("id", a.pageId).eq("user_id", userId).maybeSingle();
      const { data: updated, error } = await supabase
        .from("builder_pages").update(patch).eq("id", a.pageId).eq("user_id", userId)
        .select("*").single();
      if (error) throw error;
      return { ok: true, entity: "builder_pages", entityId: a.pageId, before: prev as Json, after: updated as Json };
    }

    return { ok: false, entity: "unknown", entityId: null, before: null, after: null, error: "invalid_action" };
  } catch (e) {
    return { ok: false, entity: "error", entityId: null, before: null, after: null, error: (e as Error).message };
  }
}

// ---------- Registro (audit_logs) ----------
async function audit(
  supabase: any,
  userId: string,
  projectId: string,
  action: string,
  entity: string,
  entityId: string | null,
  before: Json | null,
  after: Json | null,
) {
  try {
    await supabase.from("audit_logs").insert({
      user_id: userId,
      entity,
      entity_id: entityId,
      action: `edit_orchestrator.${action}`,
      before: before as any,
      after: (after ?? { projectId }) as any,
    });
  } catch { /* audit best-effort */ }
}

// ---------- Server fn pública ----------
export const orchestrateEdit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      projectId: z.string().uuid(),
      prompt: z.string().trim().min(3).max(4000),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const t0 = Date.now();

    // 1) LOCALIZAR — snapshot atual
    const raw = await loadProjectSnapshot(supabase, data.projectId, userId);
    if (!raw.pages.length) {
      throw new Error("EDIT_ORCHESTRATOR_NO_PAGES: projeto sem páginas para editar.");
    }
    const snapshot = compactSnapshot(raw);

    // 2) PLANEJAR — cérebro decide as ações
    const plan = await planActions({ prompt: data.prompt, snapshot, userId, projectId: data.projectId });
    console.log(`[edit-orchestrator] intent="${plan.intent}" actions=${plan.actions.length}`);

    // 3) EXECUTAR + 4) VALIDAR + 5) REGISTRAR
    const results: Array<{ action: PlanAction; result: Awaited<ReturnType<typeof executeAction>> }> = [];
    for (const a of plan.actions) {
      const r = await executeAction(supabase, userId, data.projectId, a);
      results.push({ action: a, result: r });
      await audit(supabase, userId, data.projectId, a.op, r.entity, r.entityId, r.before, r.after);
    }

    // Registro consolidado da intenção
    await audit(
      supabase, userId, data.projectId, "orchestrate",
      "ai_builder_projects", data.projectId,
      { prompt: data.prompt } as Json,
      { intent: plan.intent, summary: plan.summary, actions: results.length, elapsedMs: Date.now() - t0 } as Json,
    );

    const applied = results.filter((r) => r.result.ok).length;
    const failed = results.length - applied;
    return {
      status: failed === 0 ? ("applied" as const) : ("partial" as const),
      intent: plan.intent,
      summary: plan.summary,
      applied,
      failed,
      results: results.map((r) => ({
        op: r.action.op,
        entity: r.result.entity,
        entityId: r.result.entityId,
        ok: r.result.ok,
        reason: r.action.reason,
        error: r.result.error ?? null,
      })),
      elapsedMs: Date.now() - t0,
    };
  });
