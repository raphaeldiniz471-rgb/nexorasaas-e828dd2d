// Server functions do painel de gerenciamento de chaves API públicas Nexora.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listApiKeys = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("nexora_public_api_keys" as never)
      .select("id,name,key_prefix,last4,plan,status,rate_limit_per_min,expires_at,last_used_at,created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as Array<{
      id: string; name: string; key_prefix: string; last4: string; plan: string;
      status: string; rate_limit_per_min: number; expires_at: string | null;
      last_used_at: string | null; created_at: string;
    }>;
  });

export const createApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      name: z.string().trim().min(1).max(60),
      expires_at: z.string().datetime().nullish(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { mintApiKey } = await import("./nexora-public-api.server");
    const { data: prof } = await context.supabase
      .from("profiles").select("plan").eq("id", context.userId).maybeSingle();
    const plan = ["pro", "pro_plus"].includes((prof as { plan?: string } | null)?.plan ?? "") ? "pro" : "free";
    const minted = mintApiKey();
    const { data: row, error } = await context.supabase
      .from("nexora_public_api_keys" as never)
      .insert({
        user_id: context.userId,
        name: data.name,
        key_prefix: minted.prefix,
        key_hash: minted.hash,
        last4: minted.last4,
        plan,
        rate_limit_per_min: plan === "pro" ? 120 : 30,
        expires_at: data.expires_at ?? null,
      } as never)
      .select("id,name,key_prefix,last4,plan,status,rate_limit_per_min,expires_at,created_at")
      .single();
    if (error) throw new Error(error.message);
    return { key: minted.plaintext, row };
  });

export const renameApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(60) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("nexora_public_api_keys" as never)
      .update({ name: data.name } as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const revokeApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("nexora_public_api_keys" as never)
      .update({ status: "revoked" } as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listApiCalls = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ limit: z.number().int().min(1).max(200).default(50) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("nexora_public_api_calls" as never)
      .select("id,key_id,endpoint,method,status_code,credits_used,latency_ms,error,created_at")
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return (rows ?? []) as Array<{
      id: string; key_id: string; endpoint: string; method: string;
      status_code: number; credits_used: number; latency_ms: number | null;
      error: string | null; created_at: string;
    }>;
  });
