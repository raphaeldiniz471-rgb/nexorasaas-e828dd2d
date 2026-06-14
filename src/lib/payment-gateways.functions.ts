import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const providerSchema = z.enum(["mercadopago", "stripe", "kiwify", "hotmart", "eduzz", "monetizze"]);

export const listPaymentGateways = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("payment_gateways")
      .select("id,provider,public_key,webhook_url,environment,status,last_tested_at,created_at")
      .eq("user_id", context.userId)
      .order("created_at");
    if (error) throw new Error("Não foi possível carregar os gateways");
    return data ?? [];
  });

export const savePaymentGateway = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    provider: providerSchema,
    accessToken: z.string().trim().min(1).max(4096),
    publicKey: z.string().trim().max(2048).optional(),
    webhookUrl: z.string().trim().url().max(500).or(z.literal("")).optional(),
    environment: z.enum(["sandbox", "production"]),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("payment_gateways").upsert({
      user_id: context.userId,
      provider: data.provider,
      access_token: data.accessToken,
      public_key: data.publicKey || null,
      webhook_url: data.webhookUrl || null,
      environment: data.environment,
      status: "connected",
      last_tested_at: new Date().toISOString(),
    }, { onConflict: "user_id,provider" });
    if (error) throw new Error("Não foi possível salvar o gateway");
    return { ok: true };
  });

export const deletePaymentGateway = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("payment_gateways").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw new Error("Não foi possível remover o gateway");
    return { ok: true };
  });