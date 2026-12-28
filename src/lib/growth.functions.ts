import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

const OWNER_EMAIL = "raphaeldiniz471@gmail.com";

/**
 * Registra (ou atualiza) uma visita anônima na Nexora.
 * Público de propósito: precisa contar quem entrou e NÃO criou conta.
 */
// @security public-endpoint: exposição intencional; validado + rate-limited no handler.
export const trackNexoraVisit = createServerFn({ method: "POST" })
  .inputValidator((d: { visitorId?: string; userId?: string | null }) => ({
    visitorId: typeof d?.visitorId === "string" ? d.visitorId.slice(0, 64) : "",
    userId: typeof d?.userId === "string" ? d.userId.slice(0, 64) : null,
  }))
  .handler(async ({ data }) => {
    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(data.visitorId)) return { ok: false };
    const { consumeRateLimit, rateSubject } = await import("./security/rate-limit.server");
    const gate = await consumeRateLimit("api:public", rateSubject(null));
    if (!gate.allowed) return { ok: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const nowIso = new Date().toISOString();

    const { data: existing } = await supabaseAdmin
      .from("nexora_site_visits")
      .select("id, visits, converted_user_id")
      .eq("visitor_id", data.visitorId)
      .maybeSingle();

    if (existing) {
      await supabaseAdmin
        .from("nexora_site_visits")
        .update({
          last_seen_at: nowIso,
          visits: (existing.visits ?? 1) + 1,
          converted_user_id: existing.converted_user_id ?? data.userId,
        })
        .eq("id", existing.id);
    } else {
      await supabaseAdmin.from("nexora_site_visits").insert({
        visitor_id: data.visitorId,
        first_seen_at: nowIso,
        last_seen_at: nowIso,
        visits: 1,
        converted_user_id: data.userId,
      });
    }

    if (data.userId) {
      await supabaseAdmin
        .from("profiles")
        .update({ last_seen_at: nowIso })
        .eq("id", data.userId)
        .then(() => undefined, () => undefined);
    }

    return { ok: true };
  });

/** Métricas de crescimento — apenas o dono da Nexora. */
export const getNexoraGrowth = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: role } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "owner")
      .maybeSingle();
    const isOwner = !!role || context.claims?.email === OWNER_EMAIL;
    if (!isOwner) throw new Error("OWNER_ONLY");

    const { buildGrowthStats } = await import("@/lib/growth.server");
    return buildGrowthStats();
  });
