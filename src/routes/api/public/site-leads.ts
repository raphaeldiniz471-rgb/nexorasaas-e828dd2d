import { createHash } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const schema = z
  .object({
    slug: z.string().regex(/^[a-z0-9][a-z0-9-]{2,40}$/),
    name: z.string().trim().min(1).max(100),
    email: z.string().trim().email().max(255).or(z.literal("")),
    phone: z.string().trim().max(40).default(""),
    message: z.string().trim().max(2000).default(""),
    website: z.string().max(0).optional(),
    pageUrl: z.string().url().max(500).optional(),
  })
  .refine((data) => Boolean(data.email || data.phone), "Informe e-mail ou telefone");

export const Route = createFileRoute("/api/public/site-leads")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
      POST: async ({ request }) => {
        try {
          const parsed = schema.safeParse(await request.json());
          if (!parsed.success || parsed.data.website)
            return Response.json({ error: "Dados inválidos" }, { status: 400, headers: cors });
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: site } = await supabaseAdmin
            .from("published_sites")
            .select("id,user_id")
            .eq("slug", parsed.data.slug)
            .maybeSingle();
          if (!site)
            return Response.json({ error: "Site não encontrado" }, { status: 404, headers: cors });
          const ip =
            request.headers.get("cf-connecting-ip") ??
            request.headers.get("x-forwarded-for") ??
            "unknown";
          const ipHash = createHash("sha256").update(`${parsed.data.slug}:${ip}`).digest("hex");
          const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
          const { count } = await supabaseAdmin
            .from("site_leads")
            .select("id", { count: "exact", head: true })
            .eq("site_id", site.id)
            .eq("ip_hash", ipHash)
            .gte("created_at", since);
          if ((count ?? 0) >= 5)
            return Response.json({ error: "Muitas tentativas" }, { status: 429, headers: cors });
          const { error } = await supabaseAdmin
            .from("site_leads")
            .insert({
              site_id: site.id,
              owner_id: site.user_id,
              name: parsed.data.name,
              email: parsed.data.email || null,
              phone: parsed.data.phone || null,
              message: parsed.data.message || null,
              page_url: parsed.data.pageUrl ?? null,
              ip_hash: ipHash,
              user_agent: request.headers.get("user-agent")?.slice(0, 500) ?? null,
            });
          if (error) throw error;
          return Response.json({ ok: true }, { status: 201, headers: cors });
        } catch {
          return Response.json(
            { error: "Não foi possível enviar" },
            { status: 500, headers: cors },
          );
        }
      },
    },
  },
});
