import { createFileRoute } from "@tanstack/react-router";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
};
const J = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });

export const Route = createFileRoute("/api/public/v1/account")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ request }) => {
        const { extractApiKey, hashApiKey } = await import("@/lib/nexora-public-api.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const raw = extractApiKey(request);
        if (!raw) return J({ error: "missing_api_key" }, 401);
        const { data: key } = await supabaseAdmin
          .from("nexora_public_api_keys" as never)
          .select("id,user_id,name,plan,status,rate_limit_per_min,expires_at,last_used_at")
          .eq("key_hash", hashApiKey(raw))
          .maybeSingle();
        const k = key as {
          id: string; user_id: string; name: string; plan: string; status: string;
          rate_limit_per_min: number; expires_at: string | null; last_used_at: string | null;
        } | null;
        if (!k) return J({ error: "invalid_api_key" }, 401);
        const { data: credits } = await supabaseAdmin
          .from("nexora_credits").select("daily_balance,bonus_balance,daily_reset_at")
          .eq("user_id", k.user_id).maybeSingle();
        return J({
          key: { id: k.id, name: k.name, plan: k.plan, status: k.status,
            rate_limit_per_min: k.rate_limit_per_min, expires_at: k.expires_at, last_used_at: k.last_used_at },
          credits: credits ?? null,
        });
      },
    },
  },
});
