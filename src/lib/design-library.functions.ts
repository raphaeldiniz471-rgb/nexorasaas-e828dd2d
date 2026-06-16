import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type DesignComponent = {
  id: string;
  slug: string;
  name: string;
  category: string;
  niche: string | null;
  variant: string | null;
  description: string | null;
  html: string;
  css: string | null;
  animation_class: string | null;
  tags: string[];
  preview_image_url: string | null;
  score_conversion: number;
  score_design: number;
  score_usability: number;
  score_responsive: number;
  score_performance: number;
  ranking_score: number;
  priority: number;
  usage_count: number;
  status: string;
};

export const listDesignComponents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { category?: string; niche?: string; search?: string }) => d)
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("nexora_design_components")
      .select("*")
      .eq("status", "active")
      .order("ranking_score", { ascending: false })
      .limit(120);
    if (data.category) q = q.eq("category", data.category);
    if (data.niche) q = q.eq("niche", data.niche);
    if (data.search) q = q.ilike("name", `%${data.search}%`);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return (rows ?? []) as DesignComponent[];
  });

export const getTopComponents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { category: string; niche?: string; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    const args: { _category: string; _niche?: string; _limit?: number } = {
      _category: data.category,
      _limit: data.limit ?? 5,
    };
    if (data.niche) args._niche = data.niche;
    const { data: rows, error } = await context.supabase.rpc("nexora_design_top", args);
    if (error) throw new Error(error.message);
    return (rows ?? []) as DesignComponent[];
  });

export const recordComponentUsage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { componentId: string; projectId?: string; outcome?: string }) => d)
  .handler(async ({ data, context }) => {
    await context.supabase.from("nexora_design_usage").insert({
      component_id: data.componentId,
      user_id: context.userId,
      project_id: data.projectId ?? null,
      outcome: data.outcome ?? "used",
    });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.rpc as unknown;
    await supabaseAdmin
      .from("nexora_design_components")
      .update({ usage_count: 1 })
      .eq("id", data.componentId);
    return { ok: true };
  });

export const listDesignReferences = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { niche?: string; category?: string }) => d)
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("nexora_design_references")
      .select("*")
      .order("quality_score", { ascending: false })
      .limit(60);
    if (data.niche) q = q.eq("niche", data.niche);
    if (data.category) q = q.eq("category", data.category);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });
