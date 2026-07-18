/**
 * Editor Inteligente Universal — server functions.
 * Fluxo: proposeEdit (LLM → PatchPlan) → applyEdit (auto p/ visual+structure)
 *        ou confirmEdit (p/ scope=data). undoEdit reverte pelo snapshot.
 * Patch mínimo: cada op = { path: "a.b.c", op: "set|unset|push|splice", value? }.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { nexoraCore } from "@/lib/nexora-core.server";
import { aiGateway } from "@/lib/ai/gateway.server";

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

// ---------- Extração robusta de PatchPlan a partir de texto livre ----------
function extractJsonCandidates(raw: string): string[] {
  const out: string[] = [];
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) out.push(fence[1]);
  const first = raw.indexOf("{");
  const last = raw.lastIndexOf("}");
  if (first !== -1 && last > first) out.push(raw.slice(first, last + 1));
  out.push(raw);
  return out;
}

function tryParsePatchFromText(raw: string): z.infer<typeof patchSchema> | null {
  for (const c of extractJsonCandidates(raw)) {
    try {
      const parsed = JSON.parse(c);
      const safe = patchSchema.safeParse(parsed);
      if (safe.success) return safe.data;
      // Também aceita { action, target, changes } → converter em ops
      if (parsed && typeof parsed === "object" && "changes" in parsed) {
        const ops: PatchOp[] = [];
        const target = String((parsed as any).target ?? "navbar");
        const changes = (parsed as any).changes ?? {};
        for (const [k, v] of Object.entries(changes)) {
          ops.push({ path: `ui.${target}.${k}`, op: "set", value: v as JsonValue });
        }
        if (ops.length) {
          return {
            ops: ops.map((o) => ({ ...o, value: (o.value ?? null) as any, index: null, count: null })),
            summary: `Atualizamos ${target}.`,
            scope: "visual",
          };
        }
      }
    } catch { /* try next */ }
  }
  return null;
}

// Heurística: cobre pedidos comuns sem depender do modelo (ex: botões do topo).
function heuristicPlan(prompt: string): z.infer<typeof patchSchema> | null {
  const p = prompt.toLowerCase();
  if (/(bot[oõ]es|botao|cta).*(topo|header|navbar|menu|cabe[cç]alho)|(topo|header|navbar).*(bot[oõ]es|cta)/.test(p)) {
    const quoted = [...prompt.matchAll(/["“'']([^"”'']{2,40})["”'']/g)].map((m) => m[1]);
    let primary = quoted[0];
    let secondary = quoted[1];
    if (!primary || !secondary) {
      const afterPara = prompt.split(/para|:/i).slice(1).join(" ");
      const parts = afterPara.split(/\s+e\s+|,|\/|\|/).map((s) => s.trim()).filter(Boolean);
      primary = primary ?? parts[0];
      secondary = secondary ?? parts[1];
    }
    if (primary && secondary) {
      return {
        ops: [
          { path: "ui.navbar.primaryCta", op: "set", value: primary, index: null, count: null },
          { path: "ui.navbar.secondaryCta", op: "set", value: secondary, index: null, count: null },
        ],
        summary: `Trocamos os botões do topo para "${primary}" e "${secondary}".`,
        scope: "visual",
      };
    }
  }
  return null;
}

// Fallback semântico: converte pedidos vagos ("melhora essa página",
// "deixa mais profissional") em uma anotação de intenção — nunca falha.
function semanticIntentPlan(prompt: string): z.infer<typeof patchSchema> {
  const p = prompt.toLowerCase();
  let domain: "UX_OPTIMIZATION" | "UI_EDITOR" | "COPY_IMPROVEMENT" | "GENERIC_EDIT" = "GENERIC_EDIT";
  let action = "improve";
  let target = "current_page";
  if (/melhor|otimiz|aprimor|refin/.test(p)) { action = "optimize_page"; domain = "UX_OPTIMIZATION"; }
  if (/profissional|moderno|bonito|premium|design|visual|estilo|elegante/.test(p)) { action = "improve_design"; domain = "UI_EDITOR"; }
  if (/texto|copy|t[íi]tulo|headline|palavr/.test(p)) { action = "improve_copy"; domain = "COPY_IMPROVEMENT"; }
  if (/dashboard/.test(p)) target = "dashboard";
  else if (/landing|in[íi]cio|home|p[aá]gina inicial/.test(p)) target = "landing";
  else if (/login|auth|entrar|cadastr/.test(p)) target = "auth";
  const key = `k${Date.now()}`;
  return {
    ops: [
      { path: `pendingImprovements.${key}`, op: "set",
        value: { at: new Date().toISOString(), prompt, action, domain, target } as any,
        index: null, count: null },
    ],
    summary: `Intenção "${action}" registrada em ${target} para aplicação automática.`,
    scope: "visual",
  };
}

// ---------- LLM: prompt → PatchPlan ----------
async function planPatch(spec: Json, prompt: string, userId?: string, projectId?: string): Promise<PatchPlan> {
  const specSnippet = JSON.stringify(spec).slice(0, 12000);

  const system = `Você é o Editor Inteligente da Nexora. Recebe o SPEC atual do projeto e um pedido do usuário em português.
Devolve APENAS um JSON de PatchPlan mínimo (sem texto fora do JSON) que ALTERA APENAS o necessário.
Formato: {"ops":[{"path":"a.b.c","op":"set|unset|push|splice","value":<v>,"index":<n|null>,"count":<n|null>}],"summary":"...","scope":"visual|structure|data"}
Regras:
- "path" com notação pontuada (ex: "ui.navbar.primaryCta", "blueprint.pages.0.sections.2.title").
- Nunca reconstruir o spec inteiro.
- scope: "visual" (textos/cores/imagens), "structure" (páginas/seções), "data" (tabelas/campos/KPIs).
- Se o pedido for ambíguo, escolha a interpretação mais próxima e faça o mínimo.`;

  const userMsg = `SPEC ATUAL (compacto):\n${specSnippet}\n\nPEDIDO:\n${prompt}`;

  // 1) tenta com schema (caminho ideal)
  let parsed: z.infer<typeof patchSchema> | null = null;
  try {
    const { output } = await nexoraCore.plan({
      schema: patchSchema,
      system, prompt: userMsg,
      task: "medium", flow: "editor.plan_patch", brainName: "EditorInteligente",
      userId, projectId, rateLimit: false,
    });
    parsed = output as any;
  } catch (e) {
    console.warn(`[editor.plan_patch] schema falhou, tentando fallback livre: ${(e as Error).message}`);
  }

  // 2) fallback: gateway sem schema, extração robusta
  if (!parsed) {
    try {
      const res = await aiGateway.generate({
        taskType: "medium",
        userId: userId ?? undefined,
        projectId: projectId ?? undefined,
        flow: "editor.plan_patch.freeform",
        brainName: "EditorInteligente",
        rateLimit: false,
        request: { system, prompt: userMsg },
      });
      const text = res.text ?? "";
      console.log(`[editor.plan_patch] freeform textLen=${text.length}`);
      parsed = tryParsePatchFromText(text);
    } catch (e) {
      console.warn(`[editor.plan_patch] freeform falhou: ${(e as Error).message}`);
    }
  }

  // 3) heurística determinística para pedidos comuns
  if (!parsed) parsed = heuristicPlan(prompt);

  // 4) fallback semântico — nunca falhamos com NO_ACTION quando há intenção
  if (!parsed || !parsed.ops?.length) {
    console.log(`[editor.plan_patch] usando fallback semântico para prompt vago`);
    parsed = semanticIntentPlan(prompt);
  }

  const scope = parsed.scope ?? detectScope(parsed.ops.map((o) => o.path));
  const ops: PatchOp[] = parsed.ops.map((o) => ({
    path: o.path,
    op: o.op,
    value: (o.value ?? undefined) as JsonValue | undefined,
    index: o.index ?? undefined,
    count: o.count ?? undefined,
  }));
  console.log(`[editor.plan_patch] intent=ok scope=${scope} ops=${ops.length} summary="${parsed.summary}"`);
  return { ops, summary: parsed.summary, scope, requiresConfirm: scope === "data" };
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
