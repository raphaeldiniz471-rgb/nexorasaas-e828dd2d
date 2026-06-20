import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Branding = {
  colors?: Record<string, string>;
  fonts?: { family: string }[];
  logo?: string;
};

export const ingestDesignReference = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { url: string; niche?: string; category?: string }) => d)
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const key = process.env.FIRECRAWL_API_KEY;
    if (!key) throw new Error("FIRECRAWL_API_KEY ausente");

    const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        url: data.url,
        formats: ["branding", "summary", "screenshot"],
        onlyMainContent: true,
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) throw new Error(`Firecrawl ${res.status}`);
    const j = (await res.json()) as {
      data?: { branding?: Branding; summary?: string; screenshot?: string; metadata?: { title?: string } };
      branding?: Branding;
      summary?: string;
      screenshot?: string;
      metadata?: { title?: string };
    };
    const payload = j.data ?? j;
    const branding = payload.branding ?? {};
    const tags: string[] = [];
    if (branding.colors) tags.push(...Object.values(branding.colors).slice(0, 6));
    if (branding.fonts) tags.push(...branding.fonts.map((f) => f.family).slice(0, 3));

    const { data: row, error } = await context.supabase
      .from("nexora_design_references")
      .insert({
        title: payload.metadata?.title ?? data.url,
        url: data.url,
        niche: data.niche ?? null,
        category: data.category ?? null,
        screenshot_url: payload.screenshot ?? null,
        notes: payload.summary ?? null,
        tags,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });
