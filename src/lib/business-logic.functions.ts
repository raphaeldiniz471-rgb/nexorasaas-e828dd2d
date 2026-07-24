/**
 * Nexora — Business Logic server functions.
 *
 * CRUD universal + automações cross-módulo + KPIs derivados + geração de imagem.
 * Usado por qualquer SaaS gerado; nada é hardcoded por nicho.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { inferEntityDefs, summarizeBusinessLogic } from "./business-logic/engine";
import {
  runtimeExecuteEntityLifecycle,
  runtimeSyncEntityDefs,
  runtimeComputeKpis,
  runtimeGenerateRecordImage,
  type SyncEntityDefsRow,
} from "./business-logic/event-engine";
import { loadBusinessRuntime } from "./business-runtime-factory.server";

// ────────────────────────────────────────────────────────────────
// Sync entity defs — via Business Runtime (Bloco B4.1).
// ────────────────────────────────────────────────────────────────
export const syncEntityDefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        projectId: z.string().uuid(),
        pack: z.object({
          entities: z.array(z.string()).optional(),
          modules: z.array(z.string()).optional(),
          kpis: z.array(z.string()).optional(),
        }),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const defs = inferEntityDefs(data.pack);
    if (!defs.length) return { ok: true, defs: [] as Array<Record<string, string | number | boolean | null>>, summary: summarizeBusinessLogic([]) };

    const rows: SyncEntityDefsRow[] = defs.map((d) => ({
      project_id: data.projectId,
      owner_id: context.userId,
      entity_key: d.entityKey,
      display_name: d.displayName,
      icon: d.icon,
      module: d.module,
      fields: d.fields,
      relations: d.relations,
      automations: d.automations,
      kpis: d.kpis,
      image_gen: d.imageGen,
    }));

    const loaded = await loadBusinessRuntime({ projectId: data.projectId, supabase: context.supabase, bootstrap: true });
    await runtimeSyncEntityDefs(loaded.runtime, {
      supabase: context.supabase,
      projectId: data.projectId,
      ownerId: context.userId,
      rows,
    });

    return JSON.parse(JSON.stringify({ ok: true, defs, summary: summarizeBusinessLogic(defs) })) as { ok: true; defs: Array<Record<string, string | number | boolean | null>>; summary: { entityCount: number; automationCount: number; kpiCount: number; hasImageGen: boolean; modules: string[] } };
  });

// ────────────────────────────────────────────────────────────────
// List records with search + filters + pagination
// ────────────────────────────────────────────────────────────────
export const listRecords = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        projectId: z.string().uuid(),
        entityKey: z.string(),
        search: z.string().optional(),
        status: z.string().optional(),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(20),
        orderBy: z.enum(["created_at", "updated_at"]).default("created_at"),
        orderDir: z.enum(["asc", "desc"]).default("desc"),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const from = (data.page - 1) * data.pageSize;
    const to = from + data.pageSize - 1;
    let q = context.supabase
      .from("saas_records")
      .select("*", { count: "exact" })
      .eq("project_id", data.projectId)
      .eq("entity_key", data.entityKey);
    if (data.status) q = q.eq("status", data.status);
    if (data.search) q = q.ilike("search_text", `%${data.search}%`);
    q = q.order(data.orderBy, { ascending: data.orderDir === "asc" }).range(from, to);
    const { data: rows, error, count } = await q;
    if (error) throw new Error(error.message);
    return { rows: rows ?? [], total: count ?? 0, page: data.page, pageSize: data.pageSize };
  });

// ────────────────────────────────────────────────────────────────
// Save (create or update) — runs automations after write
// ────────────────────────────────────────────────────────────────
export const saveRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        projectId: z.string().uuid(),
        entityKey: z.string(),
        recordId: z.string().uuid().optional(),
        data: z.record(z.string(), z.unknown()),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const searchText = Object.values(data.data)
      .filter((v) => typeof v === "string" || typeof v === "number")
      .map(String)
      .join(" ")
      .slice(0, 500);

    // Payload SEM `status`: a autoridade de estado é exclusiva do
    // Business Runtime. No INSERT, o default do banco assume; no
    // UPDATE não tocamos em status — o Adapter aplicará
    // `RuntimeDecision.stateChanges` na sequência.
    const payload = {
      project_id: data.projectId,
      owner_id: context.userId,
      entity_key: data.entityKey,
      data: data.data,
      search_text: searchText,
    };

    let saved: { id: string } | null = null;
    let previousData: Record<string, unknown> | null = null;
    if (data.recordId) {
      const { data: prev } = await context.supabase
        .from("saas_records")
        .select("data")
        .eq("id", data.recordId)
        .maybeSingle();
      previousData = (prev?.data as Record<string, unknown>) ?? null;
      const { data: row, error } = await context.supabase
        .from("saas_records")
        .update(payload as never)
        .eq("id", data.recordId)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      saved = row;
    } else {
      const { data: row, error } = await context.supabase
        .from("saas_records")
        .insert(payload as never)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      saved = row;
    }


    // Business Runtime Engine — carregado com ExecutableRule[] reais.
    const loaded = await loadBusinessRuntime({ projectId: data.projectId, supabase: context.supabase });
    const result = await runtimeExecuteEntityLifecycle(loaded.runtime, {
      supabase: context.supabase,
      projectId: data.projectId,
      ownerId: context.userId,
      entityKey: data.entityKey,
      event: data.recordId ? "EntityUpdated" : "EntityCreated",
      recordId: saved?.id,
      data: data.data,
      previousData,
    });

    return JSON.parse(JSON.stringify({ id: saved?.id, event: result.event, effects: result.effects, kpisToRefresh: result.kpisToRefresh })) as {
      id: string | undefined;
      event: string;
      effects: Array<Record<string, string | number | boolean | null>>;
      kpisToRefresh: string[];
    };
  });

// ────────────────────────────────────────────────────────────────
// Delete record
// ────────────────────────────────────────────────────────────────
export const deleteRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ projectId: z.string().uuid(), recordId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: prev } = await context.supabase
      .from("saas_records")
      .select("entity_key, data")
      .eq("id", data.recordId)
      .eq("project_id", data.projectId)
      .maybeSingle();
    const { error } = await context.supabase
      .from("saas_records")
      .delete()
      .eq("id", data.recordId)
      .eq("project_id", data.projectId);
    if (error) throw new Error(error.message);
    let effects: Array<Record<string, unknown>> = [];
    let kpisToRefresh: string[] = [];
    if (prev?.entity_key) {
      const loaded = await loadBusinessRuntime({ projectId: data.projectId, supabase: context.supabase });
      const r = await runtimeExecuteEntityLifecycle(loaded.runtime, {
        supabase: context.supabase,
        projectId: data.projectId,
        ownerId: context.userId,
        entityKey: prev.entity_key as string,
        event: "EntityDeleted",
        recordId: data.recordId,
        data: (prev.data as Record<string, unknown>) ?? {},
        previousData: (prev.data as Record<string, unknown>) ?? {},
      });
      effects = r.effects;
      kpisToRefresh = r.kpisToRefresh;
    }
    return JSON.parse(JSON.stringify({ ok: true, effects, kpisToRefresh })) as {
      ok: true;
      effects: Array<Record<string, string | number | boolean | null>>;
      kpisToRefresh: string[];
    };
  });

// ────────────────────────────────────────────────────────────────
// Compute KPIs — via Business Runtime (Bloco B4.1).
// ────────────────────────────────────────────────────────────────
export const computeKpis = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ projectId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const loaded = await loadBusinessRuntime({ projectId: data.projectId, supabase: context.supabase, bootstrap: true });
    const r = await runtimeComputeKpis(loaded.runtime, {
      supabase: context.supabase,
      projectId: data.projectId,
      ownerId: context.userId,
    });
    return { kpis: r.kpis };
  });

// ────────────────────────────────────────────────────────────────
// Generate record image — via Business Runtime (Bloco B4.1).
// ────────────────────────────────────────────────────────────────
export const generateRecordImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        projectId: z.string().uuid(),
        recordId: z.string().uuid(),
        promptOverride: z.string().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: rec } = await context.supabase
      .from("saas_records")
      .select("id, entity_key, data")
      .eq("id", data.recordId)
      .maybeSingle();
    if (!rec) throw new Error("Record not found");
    const { data: def } = await context.supabase
      .from("saas_entity_defs")
      .select("image_gen, display_name")
      .eq("project_id", data.projectId)
      .eq("entity_key", rec.entity_key)
      .maybeSingle();

    const template =
      data.promptOverride ??
      (def?.image_gen as { promptTemplate?: string } | null)?.promptTemplate ??
      `${def?.display_name ?? rec.entity_key} profissional: {nome}. {descricao}`;

    const recData = (rec.data as Record<string, unknown>) ?? {};
    const prompt = template
      .replace(/\{nome\}/g, String(recData.nome ?? ""))
      .replace(/\{descricao\}/g, String(recData.descricao ?? ""))
      .replace(/\{categoria\}/g, String(recData.categoria ?? ""));

    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new Error("OPENAI_API_KEY ausente (Nexora AI Gateway)");
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "gpt-image-1", prompt, size: "1024x1024", quality: "low" }),
    });
    if (!res.ok) throw new Error(`Nexora image gateway ${res.status}`);
    const json = (await res.json()) as { data?: Array<{ b64_json?: string }> };
    const b64 = json.data?.[0]?.b64_json;
    if (!b64) throw new Error("Sem imagem retornada");
    const dataUrl = `data:image/png;base64,${b64}`;

    const loaded = await loadBusinessRuntime({ projectId: data.projectId, supabase: context.supabase, bootstrap: true });
    await runtimeGenerateRecordImage(loaded.runtime, {
      supabase: context.supabase,
      projectId: data.projectId,
      recordId: data.recordId,
      dataUrl,
      previousData: recData,
    });
    return { ok: true, dataUrl };
  });

// ────────────────────────────────────────────────────────────────
// Generate image for a record via Lovable AI Gateway (no external API)
// ────────────────────────────────────────────────────────────────
export const generateRecordImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        projectId: z.string().uuid(),
        recordId: z.string().uuid(),
        promptOverride: z.string().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: rec } = await context.supabase
      .from("saas_records")
      .select("id, entity_key, data")
      .eq("id", data.recordId)
      .maybeSingle();
    if (!rec) throw new Error("Record not found");
    const { data: def } = await context.supabase
      .from("saas_entity_defs")
      .select("image_gen, display_name")
      .eq("project_id", data.projectId)
      .eq("entity_key", rec.entity_key)
      .maybeSingle();

    const template =
      data.promptOverride ??
      (def?.image_gen as { promptTemplate?: string } | null)?.promptTemplate ??
      `${def?.display_name ?? rec.entity_key} profissional: {nome}. {descricao}`;

    const recData = (rec.data as Record<string, unknown>) ?? {};
    const prompt = template
      .replace(/\{nome\}/g, String(recData.nome ?? ""))
      .replace(/\{descricao\}/g, String(recData.descricao ?? ""))
      .replace(/\{categoria\}/g, String(recData.categoria ?? ""));

    // Nexora AI Gateway (OpenAI direto — Lovable AI Gateway PROIBIDO).
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new Error("OPENAI_API_KEY ausente (Nexora AI Gateway)");
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-image-1",
        prompt,
        size: "1024x1024",
        quality: "low",
      }),
    });
    if (!res.ok) throw new Error(`Nexora image gateway ${res.status}`);
    const json = (await res.json()) as { data?: Array<{ b64_json?: string }> };
    const b64 = json.data?.[0]?.b64_json;
    if (!b64) throw new Error("Sem imagem retornada");
    const dataUrl = `data:image/png;base64,${b64}`;
    await context.supabase
      .from("saas_records")
      .update({ data: { ...recData, imagem: dataUrl } as never })
      .eq("id", data.recordId);
    return { ok: true, dataUrl };
  });
