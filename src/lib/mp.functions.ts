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

    // Checkout único mensal aceitando Pix, cartão de débito e crédito.
    const body = {
      items: [
        {
          title: PLAN_NAME,
          quantity: 1,
          unit_price: PRICE,
          currency_id: "BRL",
        },
      ],
      payer: { email },
      external_reference: `plan_pro:${userId}`,
      payment_methods: {
        // Permite Pix + cartão de crédito + cartão de débito.
        excluded_payment_types: [{ id: "ticket" }, { id: "atm" }],
        installments: 12,
      },
      back_urls: {
        success: `${origin}/planos?status=ok`,
        failure: `${origin}/planos?status=fail`,
        pending: `${origin}/planos?status=pending`,
      },
      auto_return: "approved",
      notification_url: `${origin}/api/public/webhooks/mp`,
    };

    const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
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

export const createCreditCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { packageId: string }) => d)
  .handler(async ({ data, context }) => {
    const token = process.env.MP_ACCESS_TOKEN;
    if (!token) throw new Error("MP_ACCESS_TOKEN não configurado");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { userId, claims } = context;
    const email = (claims as { email?: string })?.email ?? "";
    const origin = process.env.PUBLIC_SITE_URL ?? "https://nexorasaas.lovable.app";

    const { data: pkg } = await supabaseAdmin
      .from("nexora_credit_packages")
      .select("id,name,credits,price_brl")
      .eq("id", data.packageId)
      .eq("active", true)
      .maybeSingle();
    if (!pkg) throw new Error("Pacote não encontrado");

    const { data: purchase, error: pErr } = await supabaseAdmin
      .from("nexora_credit_purchases")
      .insert({
        user_id: userId,
        package_id: pkg.id,
        credits: pkg.credits,
        amount: pkg.price_brl,
        status: "pending",
      })
      .select("id")
      .single();
    if (pErr) throw new Error(pErr.message);

    const body = {
      items: [
        {
          title: pkg.name,
          quantity: 1,
          unit_price: Number(pkg.price_brl),
          currency_id: "BRL",
        },
      ],
      payer: { email },
      external_reference: `credits:${purchase.id}`,
      payment_methods: {
        excluded_payment_types: [{ id: "ticket" }, { id: "atm" }],
        installments: 12,
      },
      back_urls: {
        success: `${origin}/creditos?status=ok`,
        failure: `${origin}/creditos?status=fail`,
        pending: `${origin}/creditos?status=pending`,
      },
      auto_return: "approved",
      notification_url: `${origin}/api/public/webhooks/mp`,
    };

    const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as { init_point?: string; id?: string; message?: string };
    if (!res.ok || !json.init_point) throw new Error(json.message || "Falha ao criar pagamento");

    if (json.id) {
      await supabaseAdmin
        .from("nexora_credit_purchases")
        .update({ mp_preference_id: json.id })
        .eq("id", purchase.id);
    }
    return { init_point: json.init_point };
  });
