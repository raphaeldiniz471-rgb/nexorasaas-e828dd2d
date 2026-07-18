/**
 * Editor Inteligente Universal — server functions.
 * Fluxo: proposeEdit (LLM → PatchPlan) → applyEdit (auto p/ visual+structure)
 *        ou confirmEdit (p/ scope=data). undoEdit reverte pelo snapshot.
 * Patch mínimo: cada op = { path: "a.b.c", op: "set|unset|push|splice", value? }.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { aiGateway } from "@/lib/ai/gateway.server";
import { Output, NoObjectGeneratedError } from "ai";

type Json = Record<string, unknown>;
type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };
type PatchOp = { path: string; op: "set" | "unset" | "push" | "splice"; value?: JsonValue; index?: number; count?: number };
type PatchPlan = {
  ops: PatchOp[];
  summary: string;
  scope: "visual" | "structure" | "data";
  requiresConfirm: boolean;
};

const patchSchema = z.object({
  ops: z.array(z.object({
    path: z.string(),
    op: z.enum(["set", "unset", "push", "splice"]),
    value: z.unknown().nullable(),
    index: z.number().nullable(),
    count: z.number().nullable(),
  })),
  summary: z.string(),
  scope: z.enum(["visual", "structure", "data"]),
});

// ---------- helpers ----------
function deepClone<T>(v: T): T { return JSON.parse(JSON.stringify(v)); }

function walk(obj: Json, path: string): { parent: Json | unknown[]; key: string | number } | null {
  const parts = path.split(".").filter(Boolean);
  if (parts.length === 0) return null;
  let cur: unknown = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    const idx = /^\d+$/.test(p) ? Number(p) : p;
    if (cur == null || typeof cur !== "object") return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    cur = (cur as any)[idx];
    if (cur == null) return null;
  }
  const last = parts[parts.length - 1];
  const key: string | number = /^\d+$/.test(last) ? Number(last) : last;
  return { parent: cur as Json, key };
}

function ensurePath(obj: Json, path: string): { parent: Json | unknown[]; key: string | number } | null {
  const parts = path.split(".").filter(Boolean);
  if (parts.length === 0) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let cur: any = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    const nextIsIndex = /^\d+$/.test(parts[i + 1]);
    const idx = /^\d+$/.test(p) ? Number(p) : p;
    if (cur[idx] == null) cur[idx] = nextIsIndex ? [] : {};
    cur = cur[idx];
  }
  const last = parts[parts.length - 1];
  const key: string | number = /^\d+$/.test(last) ? Number(last) : last;
  return { parent: cur, key };
}

function applyOps(spec: Json, ops: PatchOp[]): Json {
  const next = deepClone(spec);
  for (const op of ops) {
    const loc = op.op === "unset" ? walk(next, op.path) : ensurePath(next, op.path);
    if (!loc) continue;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const parent = loc.parent as any;
    const key = loc.key;
    if (op.op === "set") parent[key] = op.value;
    else if (op.op === "unset") {
      if (Array.isArray(parent) && typeof key === "number") parent.splice(key, 1);
      else delete parent[key];
    } else if (op.op === "push") {
      if (!Array.isArray(parent[key])) parent[key] = [];
      parent[key].push(op.value);
    } else if (op.op === "splice") {
      if (Array.isArray(parent[key])) {
        parent[key].splice(op.index ?? 0, op.count ?? 0, ...(op.value == null ? [] : [op.value]));
      }
    }
  }
  return next;
}

function detectScope(paths: string[]): "visual" | "structure" | "data" {
  const joined = paths.join(" ").toLowerCase();
  if (/entities|businesslogic|schema|kpi|automation|relation|module/.test(joined)) return "data";
  if (/pages|sections|blueprint\.pages|layout|nav|menu/.test(joined)) return "structure";
  return "visual";
}

// ---------- LLM: prompt → PatchPlan ----------
async function planPatch(spec: Json, prompt: string, userId?: string, projectId?: string): Promise<PatchPlan> {
  // spec compacto: só chaves + tipos para o modelo entender caminhos
  const specSnippet = JSON.stringify(spec).slice(0, 12000);

  const system = `Você é o Editor Inteligente da Nexora. Recebe o SPEC atual do projeto e um pedido do usuário em português.
Devolve um PatchPlan mínimo (JSON Patch simplificado) que ALTERA APENAS o necessário.
Regras:
- Nunca reconstruir o spec inteiro.
- "path" usa notação pontuada (ex: "theme.primary", "blueprint.pages.0.sections.2.title", "businessLogic.entities.3.fields").
- "op": "set" (criar/atualizar), "unset" (remover), "push" (append em array), "splice" (inserir/remover em índice).
- scope: "visual" (cores/fontes/textos/imagens/espaçamento/layout), "structure" (add/remover/reordenar seções ou páginas), "data" (tabelas/campos/KPIs/automações/regras de negócio).
- Summary curto, em português, na 1ª pessoa do plural ("Trocamos...", "Adicionamos...").
- Se o pedido for ambíguo, escolha a interpretação mais próxima e faça o mínimo.`;

  try {
    const result = await aiGateway.generate({
      taskType: "medium",
      userId,
      projectId,
      flow: "editor.plan_patch",
      brainName: "EditorInteligente",
      rateLimit: false,
      request: {
        output: Output.object({ schema: patchSchema }),
        system,
        prompt: `SPEC ATUAL (compacto):\n${specSnippet}\n\nPEDIDO:\n${prompt}`,
      },
    });
    const output = result.output as z.infer<typeof patchSchema> | undefined;
    if (!output) throw new Error("Editor não retornou plano.");
    const scope = output.scope ?? detectScope(output.ops.map((o) => o.path));
    const ops: PatchOp[] = output.ops.map((o) => ({
      path: o.path,
      op: o.op,
      value: (o.value ?? undefined) as JsonValue | undefined,
      index: o.index ?? undefined,
      count: o.count ?? undefined,
    }));
    return {
      ops,
      summary: output.summary,
      scope,
      requiresConfirm: scope === "data",
    };
  } catch (e) {
    if (NoObjectGeneratedError.isInstance(e)) {
      throw new Error("Não consegui interpretar o pedido. Reformule com mais detalhes.");
    }
    throw e;
  }
}

// ---------- server fns ----------
async function loadSpec(supabase: any, projectId: string, userId: string) {
  const { data } = await supabase
    .from("system_specs")
    .select("id,manifest,version")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

async function saveNewSpec(supabase: any, projectId: string, userId: string, systemType: string, newManifest: Json, prevVersion: number) {
  const { data, error } = await supabase
    .from("system_specs")
    .insert({
      project_id: projectId,
      user_id: userId,
      system_type: systemType,
      manifest: newManifest,
      version: prevVersion + 1,
      intention: { source: "editor" },
    })
    .select("id,version")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export const proposeEdit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), prompt: z.string().trim().min(3).max(2000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const spec = await loadSpec(supabase, data.projectId, userId);
    if (!spec) throw new Error("Spec não encontrada para este projeto.");
    const plan = await planPatch((spec.manifest ?? {}) as Json, data.prompt, userId, data.projectId);

    if (plan.requiresConfirm) {
      const { data: pending, error } = await supabase
        .from("editor_pending_edits")
        .insert({
          project_id: data.projectId,
          user_id: userId,
          plan: JSON.parse(JSON.stringify(plan)),
          prompt: data.prompt,
          status: "pending",
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return { status: "pending" as const, pendingId: pending.id, plan };
    }

    // auto-apply (visual + structure)
    return applyPlan({ supabase, userId, projectId: data.projectId, plan, prompt: data.prompt, spec });
  });

async function applyPlan(args: {
  supabase: any; userId: string; projectId: string; plan: PatchPlan; prompt: string; spec: { id: string; manifest: Json; version: number };
}) {
  const before = (args.spec.manifest ?? {}) as Json;
  const after = applyOps(before, args.plan.ops);
  const { data: specRow } = await args.supabase
    .from("system_specs")
    .select("system_type")
    .eq("id", args.spec.id)
    .maybeSingle();
  const systemType = specRow?.system_type ?? "saas";
  await saveNewSpec(args.supabase, args.projectId, args.userId, systemType, after, args.spec.version);
  await args.supabase.from("editor_snapshots").insert({
    project_id: args.projectId,
    user_id: args.userId,
    spec_before: before,
    spec_after: after,
    summary: args.plan.summary,
    scope: args.plan.scope,
  });
  return { status: "applied" as const, plan: args.plan };
}

export const confirmEdit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ pendingId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: pending } = await supabase
      .from("editor_pending_edits")
      .select("id,project_id,plan,status,prompt")
      .eq("id", data.pendingId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!pending || pending.status !== "pending") throw new Error("Edição pendente não encontrada.");
    const spec = await loadSpec(supabase, pending.project_id, userId);
    if (!spec) throw new Error("Spec ausente.");
    const plan = pending.plan as PatchPlan;
    const result = await applyPlan({
      supabase, userId, projectId: pending.project_id, plan, prompt: pending.prompt ?? "", spec,
    });
    await supabase.from("editor_pending_edits").update({ status: "applied" }).eq("id", pending.id);
    return result;
  });

export const discardEdit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ pendingId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase
      .from("editor_pending_edits")
      .update({ status: "discarded" })
      .eq("id", data.pendingId)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const undoEdit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ snapshotId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: snap } = await supabase
      .from("editor_snapshots")
      .select("id,project_id,spec_before")
      .eq("id", data.snapshotId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!snap) throw new Error("Snapshot não encontrado.");
    const cur = await loadSpec(supabase, snap.project_id, userId);
    if (!cur) throw new Error("Spec ausente.");
    const { data: specRow } = await supabase
      .from("system_specs").select("system_type").eq("id", cur.id).maybeSingle();
    await saveNewSpec(supabase, snap.project_id, userId, specRow?.system_type ?? "saas", snap.spec_before as Json, cur.version);
    return { ok: true };
  });

export const listEditorHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: snapshots } = await context.supabase
      .from("editor_snapshots")
      .select("id,summary,scope,created_at")
      .eq("project_id", data.projectId)
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    const { data: pending } = await context.supabase
      .from("editor_pending_edits")
      .select("id,plan,prompt,status,created_at")
      .eq("project_id", data.projectId)
      .eq("user_id", context.userId)
      .eq("status", "pending")
      .order("created_at", { ascending: false });
    return { snapshots: snapshots ?? [], pending: pending ?? [] };
  });
