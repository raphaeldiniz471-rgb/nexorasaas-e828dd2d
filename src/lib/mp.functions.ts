import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PRICE = 29.9;
const PLAN_NAME = "Nexora Pro";

export const createMpCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const token = process.env.MP_ACCESS_TOKEN;
    if (!token) throw new Error("MP_ACCESS_TOKEN não configurado");
    const { userId, claims } = context;
    const email = (claims as { email?: string })?.email ?? "";
    const origin = process.env.PUBLIC_SITE_URL ?? "https://nexorasaas.lovable.app";

    const body = {
      reason: PLAN_NAME,
      external_reference: userId,
      payer_email: email,
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: PRICE,
        currency_id: "BRL",
      },
      back_url: `${origin}/planos?status=ok`,
      status: "pending",
    };

    const res = await fetch("https://api.mercadopago.com/preapproval", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as { init_point?: string; message?: string };
    if (!res.ok || !json.init_point) {
      throw new Error(json.message || "Falha ao criar checkout no Mercado Pago");
    }
    return { init_point: json.init_point };
  });
