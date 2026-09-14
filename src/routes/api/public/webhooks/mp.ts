import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";

function verifySignature(
  req: Request,
  dataId: string | null,
): { ok: true } | { ok: false; reason: "missing_signature" | "stale_signature" | "invalid_signature" } {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) return { ok: false, reason: "missing_signature" };
  const sig = req.headers.get("x-signature");
  const reqId = req.headers.get("x-request-id");
  if (!sig || !reqId || !dataId) return { ok: false, reason: "missing_signature" };
  const parts = Object.fromEntries(sig.split(",").map((p) => p.trim().split("=")));
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return { ok: false, reason: "missing_signature" };
  // Replay protection: reject timestamps outside a 5-minute window.
  const age = Math.abs(Date.now() / 1000 - Number(ts) / 1000);
  if (!Number.isFinite(age) || age > 300) return { ok: false, reason: "stale_signature" };
  const manifest = `id:${dataId};request-id:${reqId};ts:${ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  try {
    const a = Buffer.from(v1, "hex");
    const b = Buffer.from(expected, "hex");
    if (a.length !== b.length) return { ok: false, reason: "invalid_signature" };
    return timingSafeEqual(a, b) ? { ok: true } : { ok: false, reason: "invalid_signature" };
  } catch {
    return { ok: false, reason: "invalid_signature" };
  }
}

export const Route = createFileRoute("/api/public/webhooks/mp")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = process.env.MP_ACCESS_TOKEN;
        if (!token) return new Response("no token", { status: 500 });
        if (!process.env.MP_WEBHOOK_SECRET) {
          console.error("[mp webhook] MP_WEBHOOK_SECRET not configured");
          return new Response("webhook secret not configured", { status: 500 });
        }


        const raw = await request.text();
        let payload: {
          type?: string;
          action?: string;
          data?: { id?: string };
          id?: string | number;
        } = {};
        try {
          payload = JSON.parse(raw);
        } catch {
          /* ignore */
        }
        const url = new URL(request.url);
        const type =
          payload.type ||
          payload.action?.split(".")[0] ||
          url.searchParams.get("type") ||
          url.searchParams.get("topic") ||
          "";
        const dataId =
          payload.data?.id || url.searchParams.get("id") || url.searchParams.get("data.id") || null;
        const eventId = String(payload.id ?? `${type}:${dataId}`);

        const verified = verifySignature(request, dataId);
        if (!verified.ok) {
          try {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            await supabaseAdmin.from("security_events").insert({
              actor_id: null,
              target_user_id: null,
              event: "payment_webhook.rejected",
              severity: "warning",
              metadata: { gateway: "mercadopago", route: "mp", reason: verified.reason },
            });
          } catch { /* never break webhook on audit failure */ }
          return new Response(verified.reason, { status: 401 });
        }
        if (!dataId) return new Response("ok");

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // === assinaturas (billing engine): preapproval + cobranças recorrentes ===
        if (type.startsWith("subscription_")) {
          try {
            const { processProviderEvent } = await import("@/lib/billing/subscription.server");
            const result = await processProviderEvent({
              eventId,
              type,
              resourceId: String(dataId),
              payload: payload as Record<string, unknown>,
            });
            return Response.json(result);
          } catch (error) {
            const msg = (error as Error).message;
            console.error("[mp webhook] falha em assinatura:", msg);
            // Recurso inexistente no provedor não deve gerar retentativas infinitas.
            if (msg.includes("PROVIDER_ERROR") || msg.includes("404")) return new Response("ignored");
            return new Response("processing_error", { status: 500 });
          }
        }

        // === preapproval (Plano Pro) ===
        if (type.startsWith("preapproval")) {
          const r = await fetch(`https://api.mercadopago.com/preapproval/${dataId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const pa = (await r.json()) as {
            status?: string;
            external_reference?: string;
            auto_recurring?: { transaction_amount?: number; currency_id?: string };
          };
          const userId = pa.external_reference;
          if (!userId) return new Response("ok");

          const { error: insErr } = await supabaseAdmin.from("payment_webhook_events").insert({
            user_id: userId,
            gateway: "mercadopago",
            event_id: eventId,
            event_type: type,
            payload: payload as never,
          });
          if (insErr && (insErr as { code?: string }).code === "23505") {
            return new Response("duplicate");
          }

          if (pa.status === "authorized") {
            const { markSubscriptionActive } = await import("@/lib/entitlements.server");
            await markSubscriptionActive(userId);
            const amount = pa.auto_recurring?.transaction_amount;
            if (typeof amount === "number" && amount > 0) {
              await supabaseAdmin.from("nexora_revenue_events").insert({
                user_id: userId,
                gateway: "mercadopago",
                kind: "subscription",
                external_id: eventId,
                amount,
                currency: pa.auto_recurring?.currency_id ?? "BRL",
                status: "approved",
                paid_at: new Date().toISOString(),
              });
            }
          } else {
            // assinatura cancelada/inadimplente → estado consolidado no servidor
            await supabaseAdmin
              .from("profiles")
              .update({ subscription_status: pa.status === "cancelled" ? "canceled" : "past_due" })
              .eq("id", userId);
            const { getBillingState } = await import("@/lib/entitlements.server");
            await getBillingState(userId);
          }

          if (pa.status === "authorized") {
            // 200 créditos bônus por ciclo (no máximo 1x a cada 25 dias)
            const { data: prof } = await supabaseAdmin
              .from("profiles")
              .select("pro_bonus_granted_at")
              .eq("id", userId)
              .maybeSingle();
            const last = (prof as { pro_bonus_granted_at?: string } | null)?.pro_bonus_granted_at;
            const eligible = !last || Date.now() - new Date(last).getTime() > 25 * 24 * 3600 * 1000;
            if (eligible) {
              const { grantPurchasedCredits } = await import("@/lib/credit-engine/engine.server");
              await grantPurchasedCredits({
                userId,
                amount: 200,
                externalRef: `pro-bonus:${userId}:${new Date().toISOString().slice(0, 7)}`,
                description: "Bônus Plano Pro",
                metadata: { provider: "mercadopago", kind: "pro_cycle_bonus" },
              });
              await supabaseAdmin
                .from("profiles")
                .update({ pro_bonus_granted_at: new Date().toISOString() })
                .eq("id", userId);
            }
          }
          return new Response("ok");
        }

        // === payment (Pacotes de Créditos) ===
        if (type === "payment") {
          const r = await fetch(`https://api.mercadopago.com/v1/payments/${dataId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const pay = (await r.json()) as {
            id?: number;
            status?: string;
            external_reference?: string;
            payment_method_id?: string;
            payment_type_id?: string;
            transaction_amount?: number;
          };
          const ref = pay.external_reference ?? "";

          // === Planos pagos via checkout único (inclui referência histórica do Pro) ===
          const modernPlan = ref.match(/^plan:(pro|pro_plus):([0-9a-f-]{36})$/i);
          if (ref.startsWith("plan_pro:") || modernPlan) {
            const planSlug = modernPlan?.[1] === "pro_plus" ? "pro_plus" : "pro";
            const userId = modernPlan?.[2] ?? ref.slice("plan_pro:".length);

            const { error: insErr } = await supabaseAdmin.from("payment_webhook_events").insert({
              user_id: userId,
              gateway: "mercadopago",
              event_id: eventId,
              event_type: type,
              payload: payload as never,
            });
            if (insErr && (insErr as { code?: string }).code === "23505") {
              return new Response("duplicate");
            }

            if (pay.status !== "approved") return new Response("ok");

            const { markSubscriptionActive } = await import("@/lib/entitlements.server");
            await markSubscriptionActive(userId, planSlug);

            if (typeof pay.transaction_amount === "number" && pay.transaction_amount > 0) {
              await supabaseAdmin.from("nexora_revenue_events").insert({
                user_id: userId,
                gateway: "mercadopago",
                kind: "subscription",
                external_id: String(pay.id ?? dataId),
                amount: pay.transaction_amount,
                currency: "BRL",
                status: "approved",
                paid_at: new Date().toISOString(),
              });
            }


            const { data: prof } = await supabaseAdmin
              .from("profiles")
              .select("pro_bonus_granted_at")
              .eq("id", userId)
              .maybeSingle();
            const last = (prof as { pro_bonus_granted_at?: string } | null)?.pro_bonus_granted_at;
            const eligible = !last || Date.now() - new Date(last).getTime() > 25 * 24 * 3600 * 1000;
            if (eligible) {
              const { grantPurchasedCredits } = await import("@/lib/credit-engine/engine.server");
              await grantPurchasedCredits({
                userId,
                amount: planSlug === "pro_plus" ? 600 : 200,
                externalRef: `${planSlug}-bonus:${userId}:${new Date().toISOString().slice(0, 7)}`,
                description: `Bônus Plano ${planSlug === "pro_plus" ? "Pro+" : "Pro"}`,
                metadata: { provider: "mercadopago", kind: `${planSlug}_cycle_bonus` },
              });
              await supabaseAdmin
                .from("profiles")
                .update({ pro_bonus_granted_at: new Date().toISOString() })
                .eq("id", userId);
            }
            return new Response("ok");
          }

          // === Compra de domínio ===
          if (ref.startsWith("domain:")) {
            const orderId = ref.slice("domain:".length);
            if (pay.status !== "approved") {
              await supabaseAdmin
                .from("domain_orders")
                .update({ payment_status: pay.status ?? "pending" } as never)
                .eq("id", orderId)
                .neq("payment_status", "paid");
              return new Response("ok");
            }
            const { settleDomainOrder } = await import("@/lib/domains/order-settlement.server");
            await settleDomainOrder({
              orderId,
              paymentId: String(pay.id ?? dataId),
              method: pay.payment_method_id ?? pay.payment_type_id ?? null,
            });
            return new Response("ok");
          }

          if (!ref.startsWith("credits:")) {
            // Pagamento avulso de assinatura (billing engine) — idempotente lá dentro.
            try {
              const { processProviderEvent } = await import("@/lib/billing/subscription.server");
              const result = await processProviderEvent({
                eventId: `mp:${eventId}`,
                type: "payment",
                resourceId: String(dataId),
                payload: payload as Record<string, unknown>,
              });
              return Response.json(result);
            } catch (error) {
              console.error("[mp webhook] falha em pagamento:", (error as Error).message);
              return new Response("ok");
            }
          }
          const purchaseId = ref.slice("credits:".length);

          const { data: purchase } = await supabaseAdmin
            .from("nexora_credit_purchases")
            .select("id,user_id,credits,status,mp_payment_id")
            .eq("id", purchaseId)
            .maybeSingle();
          if (!purchase) return new Response("ok");

          // Idempotência: já creditado
          if (purchase.status === "paid") return new Response("duplicate");

          if (pay.status !== "approved") {
            await supabaseAdmin
              .from("nexora_credit_purchases")
              .update({ status: pay.status ?? "pending" })
              .eq("id", purchaseId);
            return new Response("ok");
          }

          // Marca como pago de forma atômica via filtro de status
          const { data: upd } = await supabaseAdmin
            .from("nexora_credit_purchases")
            .update({
              status: "paid",
              mp_payment_id: String(pay.id ?? dataId),
              method: pay.payment_method_id ?? pay.payment_type_id ?? null,
              paid_at: new Date().toISOString(),
            })
            .eq("id", purchaseId)
            .neq("status", "paid")
            .select("id")
            .maybeSingle();
          if (!upd) return new Response("duplicate");

          const { grantPurchasedCredits } = await import("@/lib/credit-engine/engine.server");
          await grantPurchasedCredits({
            userId: purchase.user_id,
            amount: purchase.credits,
            externalRef: `mp-purchase:${purchaseId}`,
            description: `Compra de ${purchase.credits} créditos`,
            metadata: { provider: "mercadopago", paymentId: String(pay.id ?? dataId) },
          });

          return new Response("ok");
        }

        return new Response("ok");
      },
      GET: async () => new Response("ok"),
    },
  },
});
