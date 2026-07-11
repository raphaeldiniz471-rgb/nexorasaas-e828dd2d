import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
  "Access-Control-Max-Age": "86400",
};
const J = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });

const BodySchema = z.object({
  prompt: z.string().min(3).max(2000),
  mode: z.enum(["photo", "video"]).optional(),
  aspect: z.enum(["1:1", "9:16", "16:9", "4:5"]).optional(),
  duration: z.number().int().min(5).max(60).optional(),
  frames: z.number().int().min(1).max(15).optional(),
  niche: z.string().max(120).optional(),
  platform: z.string().max(60).optional(),
  objective: z.string().max(120).optional(),
  audience: z.string().max(200).optional(),
  product: z.string().max(200).optional(),
  offer: z.string().max(200).optional(),
  cta: z.string().max(120).optional(),
  style: z.string().max(200).optional(),
  quality: z.enum(["HD", "FullHD", "2K", "4K", "8K"]).optional(),
  voice: z.enum(["alloy", "echo", "fable", "onyx", "nova", "shimmer"]).optional(),
});

export const Route = createFileRoute("/api/public/v1/creative")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const t0 = Date.now();
        const { extractApiKey, hashApiKey } = await import("@/lib/nexora-public-api.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const raw = extractApiKey(request);
        if (!raw) return J({ error: "missing_api_key" }, 401);
        const keyHash = hashApiKey(raw);
        const { data: key } = await supabaseAdmin
          .from("nexora_public_api_keys" as never)
          .select("id,user_id,status,plan,rate_limit_per_min,expires_at")
          .eq("key_hash", keyHash)
          .maybeSingle();
        const k = key as {
          id: string; user_id: string; status: string; plan: string;
          rate_limit_per_min: number; expires_at: string | null;
        } | null;
        if (!k) return J({ error: "invalid_api_key" }, 401);
        if (k.status !== "active") return J({ error: "key_revoked" }, 401);
        if (k.expires_at && new Date(k.expires_at).getTime() < Date.now())
          return J({ error: "key_expired" }, 401);

        // Rate limit por chave (janela de 60s via owner_rate_limits reutilizado por bucket próprio)
        const { error: rlErr } = await supabaseAdmin.rpc("owner_check_rate_limit" as never, {
          _actor_id: k.user_id,
          _bucket: `api:${k.id}`,
          _max: k.rate_limit_per_min,
          _window_seconds: 60,
        } as never);
        if (rlErr) return J({ error: "rate_limited" }, 429);

        let body: z.infer<typeof BodySchema>;
        try {
          body = BodySchema.parse(await request.json());
        } catch (e) {
          return J({ error: "invalid_body", detail: (e as Error).message }, 400);
        }

        // Consumo de créditos (bloqueia se sem saldo)
        try {
          await supabaseAdmin.rpc("nexora_consume_credits" as never, {
            _user_id: k.user_id,
            _amount: 1,
            _kind: "public_api_creative",
            _description: "API pública: /v1/creative",
            _project_id: undefined as unknown as string,
          } as never);
        } catch {
          await supabaseAdmin.from("nexora_public_api_calls" as never).insert({
            key_id: k.id, user_id: k.user_id, endpoint: "/v1/creative",
            method: "POST", status_code: 402, credits_used: 0,
            latency_ms: Date.now() - t0, error: "no_credits",
          } as never);
          return J({ error: "insufficient_credits" }, 402);
        }

        try {
          const { generateCreative } = await import("@/lib/creative-engine.server");
          const result = await generateCreative(body, []);
          await supabaseAdmin
            .from("nexora_public_api_keys" as never)
            .update({ last_used_at: new Date().toISOString() } as never)
            .eq("id", k.id);
          await supabaseAdmin.from("nexora_public_api_calls" as never).insert({
            key_id: k.id, user_id: k.user_id, endpoint: "/v1/creative",
            method: "POST", status_code: 200, credits_used: 1,
            latency_ms: Date.now() - t0,
          } as never);
          return J({ ok: true, data: result });
        } catch (e) {
          const msg = (e as Error).message || "generation_failed";
          await supabaseAdmin.from("nexora_public_api_calls" as never).insert({
            key_id: k.id, user_id: k.user_id, endpoint: "/v1/creative",
            method: "POST", status_code: 500, credits_used: 1,
            latency_ms: Date.now() - t0, error: msg,
          } as never);
          return J({ error: "generation_failed", detail: msg }, 500);
        }
      },
    },
  },
});
