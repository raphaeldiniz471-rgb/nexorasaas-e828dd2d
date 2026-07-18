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
import { dispatchBusinessEvent } from "./business-logic/event-engine";

// ────────────────────────────────────────────────────────────────
// Sync entity defs for a project from a NichePack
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

    const rows = defs.map((d) => ({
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

    const { error } = await context.supabase
      .from("saas_entity_defs")
      .upsert(rows as never, { onConflict: "project_id,entity_key" });
    if (error) throw new Error(error.message);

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
        status: z.string().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    // pull def
    const { data: def } = await context.supabase
      .from("saas_entity_defs")
      .select("*")
      .eq("project_id", data.projectId)
      .eq("entity_key", data.entityKey)
      .maybeSingle();

    const searchText = Object.values(data.data)
      .filter((v) => typeof v === "string" || typeof v === "number")
      .map(String)
      .join(" ")
      .slice(0, 500);

    const payload = {
      project_id: data.projectId,
      owner_id: context.userId,
      entity_key: data.entityKey,
      status: data.status ?? "active",
      data: data.data,
      search_text: searchText,
    };

    let saved: { id: string } | null = null;
    if (data.recordId) {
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

    // Run automations (create only, best-effort)
    const effects: Array<Record<string, unknown>> = [];
    if (!data.recordId && def) {
      const automations = (def.automations ?? []) as EntityDef["automations"];
      for (const auto of automations) {
        if (auto.on !== "create") continue;
        for (const eff of auto.effects) {
          try {
            if (eff.kind === "refresh_kpi") {
              effects.push({ kind: "refresh_kpi", kpi: eff.kpi });
            } else if (eff.kind === "record_finance") {
              const amount = Number(data.data[eff.amountField] ?? 0);
              if (amount > 0) {
                await context.supabase.from("saas_records").insert(({
                  project_id: data.projectId,
                  owner_id: context.userId,
                  entity_key: "movimento_financeiro",
                  status: "confirmed",
                  data: {
                    direcao: eff.direction,
                    valor: amount,
                    descricao: String(data.data[eff.descField ?? "nome"] ?? data.entityKey),
                    origem_entidade: data.entityKey,
                    origem_id: saved?.id,
                  },
                  search_text: `financeiro ${data.entityKey} ${amount}`,
                } as never));
                effects.push({ kind: "record_finance", amount });
              }
            } else if (eff.kind === "adjust_stock") {
              // itens: [{ ref, qty }]
              const itens = (data.data[eff.sourceField] ?? []) as Array<{ ref?: string; qty?: number }>;
              for (const it of Array.isArray(itens) ? itens : []) {
                if (!it.ref) continue;
                const { data: target } = await context.supabase
                  .from("saas_records")
                  .select("id, data")
                  .eq("project_id", data.projectId)
                  .eq("entity_key", eff.entity)
                  .eq("id", it.ref)
                  .maybeSingle();
                if (target) {
                  const current = Number((target.data as Record<string, unknown>)?.estoque ?? 0);
                  const q = Number(it.qty ?? 1);
                  const next = eff.delta === "decrement" ? current - q : current + q;
                  await context.supabase
                    .from("saas_records")
                    .update({ data: { ...(target.data as object), estoque: next } as never })
                    .eq("id", target.id);
                }
              }
              effects.push({ kind: "adjust_stock", entity: eff.entity });
            } else if (eff.kind === "append_history") {
              effects.push({ kind: "append_history" });
            }
          } catch (e) {
            console.warn("[business-logic] automation failed", (e as Error).message);
          }
        }
      }
      if (effects.length) {
        await context.supabase.from("saas_events").insert(({
          project_id: data.projectId,
          owner_id: context.userId,
          source_entity: data.entityKey,
          source_record_id: saved?.id,
          event_type: "record_created",
          payload: data.data,
          effects,
        } as never));
      }
    }

    return JSON.parse(JSON.stringify({ id: saved?.id, effects })) as { id: string | undefined; effects: Array<Record<string, string | number | boolean | null>> };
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
    const { error } = await context.supabase
      .from("saas_records")
      .delete()
      .eq("id", data.recordId)
      .eq("project_id", data.projectId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ────────────────────────────────────────────────────────────────
// Compute KPIs from real records
// ────────────────────────────────────────────────────────────────
export const computeKpis = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ projectId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: defs } = await context.supabase
      .from("saas_entity_defs")
      .select("entity_key, kpis")
      .eq("project_id", data.projectId);
    const out: Array<{ key: string; label: string; value: number }> = [];
    for (const d of defs ?? []) {
      for (const k of (d.kpis ?? []) as Array<{ key: string; label: string; source: string; agg: string; field?: string }>) {
        const q = context.supabase
          .from("saas_records")
          .select("data, status", { count: "exact", head: k.agg === "count" || k.agg === "count_active" })
          .eq("project_id", data.projectId)
          .eq("entity_key", k.source);
        if (k.agg === "count_active") q.eq("status", "active");
        const { data: rows, count, error } = await q;
        if (error) continue;
        let value = 0;
        if (k.agg === "count" || k.agg === "count_active") value = count ?? 0;
        else if (k.agg === "sum" && k.field) {
          for (const r of rows ?? []) value += Number((r.data as Record<string, unknown>)?.[k.field] ?? 0);
        } else if (k.agg === "avg" && k.field && rows?.length) {
          for (const r of rows) value += Number((r.data as Record<string, unknown>)?.[k.field] ?? 0);
          value = value / rows.length;
        }
        out.push({ key: k.key, label: k.label, value });
        await context.supabase.from("saas_kpi_snapshots").upsert(
          {
            project_id: data.projectId,
            owner_id: context.userId,
            kpi_key: k.key,
            value,
            meta: { label: k.label, source: k.source, agg: k.agg } as never,
            computed_at: new Date().toISOString(),
          },
          { onConflict: "project_id,kpi_key" },
        );
      }
    }
    return { kpis: out };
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

    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY ausente");
    const res = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai/gpt-image-2",
        prompt,
        size: "1024x1024",
        quality: "low",
      }),
    });
    if (!res.ok) throw new Error(`AI gateway ${res.status}`);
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
