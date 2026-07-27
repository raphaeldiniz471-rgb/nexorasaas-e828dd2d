import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const uuid = z.string().uuid();

export const listPages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("builder_pages")
      .select("id, slug, title, status, order_index, meta, updated_at")
      .eq("project_id", data.projectId)
      .order("order_index", { ascending: true });
    if (error) throw error;
    return rows ?? [];
  });

const architecturalMeta = z.object({
  origin: z.string().min(1),
  why: z.string().min(1),
  evidence: z.array(z.string().min(1)).min(1),
  trace: z.record(z.string(), z.unknown()),
}).catchall(z.unknown());

export const upsertPage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: uuid.optional(),
      projectId: uuid,
      slug: z.string().min(1).max(120),
      title: z.string().max(200).optional(),
      status: z.enum(["draft", "published"]).optional(),
      order_index: z.number().int().optional(),
      meta: architecturalMeta,
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const row = {
      id: data.id,
      project_id: data.projectId,
      user_id: context.userId,
      slug: data.slug,
      title: data.title ?? null,
      status: data.status ?? "draft",
      order_index: data.order_index ?? 0,
      meta: data.meta as never,
    };
    const { data: out, error } = await context.supabase
      .from("builder_pages")
      .upsert(row, { onConflict: "id" })
      .select()
      .single();
    if (error) throw error;
    return out;
  });


export const deletePage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("builder_pages").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const listComponents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pageId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("page_components")
      .select("id, type, content, styles, order_index, updated_at")
      .eq("page_id", data.pageId)
      .order("order_index", { ascending: true });
    if (error) throw error;
    return rows ?? [];
  });

export const upsertComponent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: uuid.optional(),
      pageId: uuid,
      type: z.string().min(1).max(60),
      content: z.record(z.string(), z.unknown()).optional(),
      styles: z.record(z.string(), z.unknown()).optional(),
      order_index: z.number().int().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const row = {
      id: data.id,
      page_id: data.pageId,
      user_id: context.userId,
      type: data.type,
      content: (data.content ?? {}) as never,
      styles: (data.styles ?? {}) as never,
      order_index: data.order_index ?? 0,
    };
    const { data: out, error } = await context.supabase
      .from("page_components")
      .upsert(row, { onConflict: "id" })
      .select()
      .single();
    if (error) throw error;
    return out;
  });

export const deleteComponent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("page_components").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const reorderComponents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      pageId: uuid,
      order: z.array(z.object({ id: uuid, order_index: z.number().int() })),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    for (const item of data.order) {
      const { error } = await context.supabase
        .from("page_components")
        .update({ order_index: item.order_index })
        .eq("id", item.id)
        .eq("page_id", data.pageId);
      if (error) throw error;
    }
    return { ok: true };
  });
