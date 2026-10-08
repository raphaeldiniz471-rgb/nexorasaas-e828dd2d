import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { bfSyncPayment, BF_PRICE } from "./bf.server";

export const bfCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const token = process.env["BARBERFLOW_MP_ACCESS_TOKEN"];
    if (!token) throw new Error("Pagamento indisponível no momento.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: pay, error } = await (supabaseAdmin as any).from("bf_payments").insert({ user_id: context.userId, amount: BF_PRICE }).select("id").single();
    if (error || !pay) throw new Error("Não foi possível iniciar o pagamento.");
    const origin = new URL(getRequest().url).origin;
    const back = `${origin}/barberflow?pago=1`;
    const email = (context.claims as any)?.email;
    const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ title: "BarberFlow PRO — mensal", quantity: 1, unit_price: BF_PRICE, currency_id: "BRL" }],
        external_reference: pay.id,
        notification_url: `${origin}/api/public/barberflow-webhook`,
        back_urls: { success: back, failure: back, pending: back },
        auto_return: "approved",
        payer: email ? { email } : undefined,
      }),
    });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok || !j.init_point) { console.error("[barberflow mp]", r.status); throw new Error("O Mercado Pago recusou a criação do pagamento."); }
    return { url: String(j.init_point) };
  });

export const bfConfirm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { paymentId: string }) => ({ paymentId: String(d.paymentId).replace(/\D/g, "").slice(0, 30) }))
  .handler(async ({ data }) => ({ status: data.paymentId ? await bfSyncPayment(data.paymentId) : null }));

export const bfCancel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (supabaseAdmin as any).from("bf_subscriptions").update({ status: "cancelada", canceled_at: new Date().toISOString() }).eq("user_id", context.userId);
    return { ok: true };
  });
