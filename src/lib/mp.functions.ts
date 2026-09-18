import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { z } from "zod";

const paidPlanSchema = z.object({ planSlug: z.enum(["pro", "pro_plus"]).default("pro") });
type PaidPlanSlug = z.infer<typeof paidPlanSchema>["planSlug"];

async function loadPaidPlan(userId: string, planSlug: PaidPlanSlug) {
  const { getPlan } = await import("@/lib/billing/subscription.server");
  const { getBillingState } = await import("@/lib/entitlements.server");
  const [plan, billing] = await Promise.all([getPlan(planSlug), getBillingState(userId)]);
  if (plan.priceCents <= 0) throw new Error("Plano indisponível para assinatura.");
  if (billing.plan === planSlug && billing.isPaid) throw new Error("Este já é o seu plano atual.");
  if (billing.plan === "pro_plus" && planSlug === "pro") throw new Error("Sua conta já possui o Plano Pro+.");
  return { ...plan, price: plan.priceCents / 100 };
}

function planReference(planSlug: PaidPlanSlug, userId: string) {
  return `plan:${planSlug}:${userId}`;
}

export const createMpCheckout = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((data) => paidPlanSchema.parse(data ?? {}))
  .handler(async ({ data, context }) => {
    const token = process.env.MP_ACCESS_TOKEN;
    if (!token) throw new Error("MP_ACCESS_TOKEN não configurado");
    const { userId, claims } = context;
    const plan = await loadPaidPlan(userId, data.planSlug);
    const email = (claims as { email?: string })?.email ?? "";
    const origin = process.env.PUBLIC_SITE_URL ?? "https://mynexora.org";

    // Checkout único mensal aceitando Pix, cartão de débito e crédito.
    const body = {
      items: [
        {
          title: plan.name,
          quantity: 1,
          unit_price: plan.price,
          currency_id: "BRL",
        },
      ],
      payer: { email },
      external_reference: planReference(data.planSlug, userId),
      payment_methods: {
        // Permite Pix + cartão de crédito + cartão de débito.
        excluded_payment_types: [{ id: "atm" }],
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
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { packageId: string }) => d)
  .handler(async ({ data, context }) => {
    const token = process.env.MP_ACCESS_TOKEN;
    if (!token) throw new Error("MP_ACCESS_TOKEN não configurado");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { userId, claims } = context;
    const email = (claims as { email?: string })?.email ?? "";
    const origin = process.env.PUBLIC_SITE_URL ?? "https://mynexora.org";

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
        excluded_payment_types: [{ id: "atm" }],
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

/**
 * Reconciliação: quando webhook do MP não chega, consulta a API pelo external_reference
 * e aplica o mesmo efeito colateral (liberar Pro / creditar pacote).
 * Chamado pelo frontend ao retornar do checkout.
 */
export const reconcileMpPayments = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const token = process.env.MP_ACCESS_TOKEN;
    if (!token) return { updated: 0 };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { userId } = context;
    let updated = 0;

    const searchByRef = async (ref: string) => {
      const r = await fetch(
        `https://api.mercadopago.com/v1/payments/search?external_reference=${encodeURIComponent(ref)}&sort=date_created&criteria=desc&limit=5`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!r.ok) return [] as Array<{ id: number; status: string; payment_method_id?: string; payment_type_id?: string }>;
      const j = (await r.json()) as { results?: Array<{ id: number; status: string; payment_method_id?: string; payment_type_id?: string }> };
      return j.results ?? [];
    };

    // 1. Reconciliar compras de créditos pendentes
    const { data: pending } = await supabaseAdmin
      .from("nexora_credit_purchases")
      .select("id,user_id,credits,status")
      .eq("user_id", userId)
      .eq("status", "pending");
    for (const p of pending ?? []) {
      const payments = await searchByRef(`credits:${p.id}`);
      const approved = payments.find((pay) => pay.status === "approved");
      if (!approved) {
        const latest = payments[0];
        if (latest && latest.status !== "pending") {
          await supabaseAdmin
            .from("nexora_credit_purchases")
            .update({ status: latest.status })
            .eq("id", p.id);
        }
        continue;
      }
      const { data: upd } = await supabaseAdmin
        .from("nexora_credit_purchases")
        .update({
          status: "paid",
          mp_payment_id: String(approved.id),
          method: approved.payment_method_id ?? approved.payment_type_id ?? null,
          paid_at: new Date().toISOString(),
        })
        .eq("id", p.id)
        .neq("status", "paid")
        .select("id")
        .maybeSingle();
      if (upd) {
        const { grantPurchasedCredits } = await import("@/lib/credit-engine/engine.server");
        await grantPurchasedCredits({
          userId: p.user_id,
          amount: p.credits,
          externalRef: `mp-purchase:${p.id}`,
          description: `Compra de ${p.credits} créditos`,
          metadata: { provider: "mercadopago", paymentId: String(approved.id) },
        });
        updated++;
      }
    }

    // 2. Reconciliar planos pagos (mantém a referência histórica do Pro).
    for (const planSlug of ["pro_plus", "pro"] as const) {
      const refs = planSlug === "pro" ? [planReference(planSlug, userId), `plan_pro:${userId}`] : [planReference(planSlug, userId)];
      const batches = await Promise.all(refs.map(searchByRef));
      const approved = batches.flat().find((pay) => pay.status === "approved");
      if (!approved) continue;
      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("plan,pro_bonus_granted_at")
        .eq("id", userId)
        .maybeSingle();
      const { markSubscriptionActive } = await import("@/lib/entitlements.server");
      if ((prof as { plan?: string } | null)?.plan !== planSlug) updated++;
      await markSubscriptionActive(userId, planSlug);
      const last = (prof as { pro_bonus_granted_at?: string } | null)?.pro_bonus_granted_at;
      const eligible = planSlug === "pro" && (!last || Date.now() - new Date(last).getTime() > 25 * 24 * 3600 * 1000);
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
      break;
    }

    return { updated };
  });


/* ------------------------------------------------------------------ *
 * Pagamento nativo do Plano Pro (Pix com QR Code + cartão) — sem sair
 * da Nexora. Usa a mesma chave MP_ACCESS_TOKEN já conectada.
 * ------------------------------------------------------------------ */

async function mpPay(body: Record<string, unknown>, deviceId?: string, idempotencyKey?: string) {
  const { mpCreatePayment } = await import("@/lib/billing/mp-charge.server");
  return mpCreatePayment(body, {
    deviceId,
    idempotencyKey: idempotencyKey ?? `${String(body["external_reference"] ?? "nexora")}:${String(body["payment_method_id"] ?? "")}:${String(body["token"] ?? crypto.randomUUID())}`,
  });
}


/** Libera o Plano Pro (idempotente) após pagamento aprovado. */
async function activatePaidPlan(userId: string, planSlug: PaidPlanSlug) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { markSubscriptionActive } = await import("@/lib/entitlements.server");
  await markSubscriptionActive(userId, planSlug);
  const { data: prof } = await supabaseAdmin
    .from("profiles")
    .select("pro_bonus_granted_at")
    .eq("id", userId)
    .maybeSingle();
  const last = (prof as { pro_bonus_granted_at?: string } | null)?.pro_bonus_granted_at;
  if (planSlug === "pro" && (!last || Date.now() - new Date(last).getTime() > 25 * 24 * 3600 * 1000)) {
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

/** Cria a cobrança Pix e devolve QR Code + código copia e cola. */
export const createProPix = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((data) => paidPlanSchema.parse(data ?? {}))
  .handler(async ({ data, context }) => {
    const { userId, claims } = context;
    const email = (claims as { email?: string })?.email ?? "";
    const origin = process.env.PUBLIC_SITE_URL ?? "https://mynexora.org";
    const plan = await loadPaidPlan(userId, data.planSlug);
    const json = await mpPay({
      transaction_amount: plan.price,
      description: plan.name,
      payment_method_id: "pix",
      external_reference: planReference(data.planSlug, userId),
      notification_url: `${origin}/api/public/webhooks/mp`,
      payer: { email },
    });
    const tx = json["point_of_interaction"]?.transaction_data ?? {};
    return {
      paymentId: String(json["id"]),
      status: String(json["status"] ?? "pending"),
      qrCodeBase64: (tx.qr_code_base64 as string | undefined) ?? null,
      qrCode: (tx.qr_code as string | undefined) ?? null,
      amount: plan.price,
    };
  });

/** Cobra no cartão de crédito/débito com o token gerado no navegador. */
export const payProWithCard = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: {
    planSlug?: "pro" | "pro_plus";
    cardTokenId: string;
    paymentMethodId: string;
    installments?: number;
    docNumber: string;
    issuerId?: string;
    deviceId?: string;
    holderName?: string;
  }) => ({ ...d, planSlug: d.planSlug ?? "pro" }))
  .handler(async ({ data, context }) => {
    const { userId, claims } = context;
    const email = (claims as { email?: string })?.email ?? "";
    const origin = process.env.PUBLIC_SITE_URL ?? "https://mynexora.org";
    const plan = await loadPaidPlan(userId, data.planSlug);
    const { payerInfo, logPaymentAttempt, friendlyRejection } = await import("@/lib/billing/mp-charge.server");
    const who = payerInfo({ email, holderName: data.holderName, docNumber: data.docNumber });
    const json = await mpPay({
      transaction_amount: plan.price,
      description: plan.name,
      statement_descriptor: "NEXORA",
      token: data.cardTokenId,
      payment_method_id: data.paymentMethodId,
      ...(data.issuerId ? { issuer_id: data.issuerId } : {}),
      installments: data.installments ?? 1,
      external_reference: planReference(data.planSlug, userId),
      notification_url: `${origin}/api/public/webhooks/mp`,
      capture: true,
      // Em vez de recusar por risco, o provedor pede autenticação do banco (3DS).
      three_d_secure_mode: "optional",
      metadata: { user_id: userId, plan_slug: data.planSlug },
      additional_info: {
        items: [{
          id: `plan_${data.planSlug}`, title: plan.name, description: `${plan.name} — assinatura mensal`,
          quantity: 1, unit_price: plan.price, category_id: "services",
        }],
        payer: who.additionalPayer,
      },
      payer: who.payer,
    }, data.deviceId, `${planReference(data.planSlug, userId)}:${data.cardTokenId}`);
    const status = String(json["status"] ?? "");
    const detail = String(json["status_detail"] ?? "");
    await logPaymentAttempt(userId, json, plan.name);
    if (status === "approved") await activatePaidPlan(userId, data.planSlug);
    return {
      paymentId: String(json["id"]),
      status,
      detail,
      message: friendlyRejection(detail, status),
      threeDsUrl: (json["three_ds_info"]?.external_resource_url as string | undefined) ?? null,
    };
  });



/** Consulta o status do pagamento e libera o Pro quando aprovado. */
export const checkProPayment = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { paymentId: string; planSlug?: "pro" | "pro_plus" }) => ({ ...d, planSlug: d.planSlug ?? "pro" }))
  .handler(async ({ data, context }) => {
    const token = process.env.MP_ACCESS_TOKEN;
    if (!token) return { status: "unknown", pro: false };
    const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(data.paymentId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = (await res.json()) as Record<string, any>;
    const status = String(json["status"] ?? "unknown");
    const ref = String(json["external_reference"] ?? "");
    if (status === "approved" && ref === planReference(data.planSlug, context.userId)) {
      await activatePaidPlan(context.userId, data.planSlug);
      return { status, pro: true };
    }
    return { status, pro: false };
  });

/* ------------------------------------------------------------------ *
 * Pagamento nativo de pacotes de crédito (Pix + cartão) — sem sair da
 * Nexora. Reutiliza a mesma chave MP_ACCESS_TOKEN.
 * ------------------------------------------------------------------ */

const creditQuoteSchema = z.object({
  packageId: z.string().uuid().optional(),
  credits: z.number().int().min(500).max(100_000).optional(),
}).refine((value) => Boolean(value.packageId) !== Boolean(value.credits), {
  message: "Escolha um pacote ou informe uma quantidade personalizada.",
});

type CreditPack = { id: string | null; name: string; credits: number; price_brl: number };

async function loadPack(input: z.infer<typeof creditQuoteSchema>): Promise<CreditPack> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (input.packageId) {
    const { data: pkg } = await supabaseAdmin
      .from("nexora_credit_packages")
      .select("id,name,credits,price_brl")
      .eq("id", input.packageId)
      .eq("active", true)
      .maybeSingle();
    if (!pkg) throw new Error("Pacote não encontrado");
    return { id: pkg.id, name: pkg.name, credits: pkg.credits, price_brl: Number(pkg.price_brl) };
  }

  const credits = input.credits;
  if (!credits) throw new Error("Quantidade de créditos inválida.");
  const { data: exact } = await supabaseAdmin
    .from("nexora_credit_packages")
    .select("id,name,credits,price_brl")
    .eq("credits", credits)
    .eq("active", true)
    .maybeSingle();
  if (exact) return { id: exact.id, name: exact.name, credits: exact.credits, price_brl: Number(exact.price_brl) };

  const { data: reference } = await supabaseAdmin
    .from("nexora_credit_packages")
    .select("price_brl,credits")
    .eq("credits", 1000)
    .eq("active", true)
    .maybeSingle();
  if (!reference) throw new Error("O cálculo de créditos está temporariamente indisponível.");
  const unitPrice = Number(reference.price_brl) / Number(reference.credits);
  return {
    id: null,
    name: `${credits.toLocaleString("pt-BR")} Créditos Nexora`,
    credits,
    price_brl: Math.round(credits * unitPrice * 100) / 100,
  };
}

export const quoteCreditPurchase = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((data: unknown) => creditQuoteSchema.parse(data))
  .handler(async ({ data }) => {
    const pack = await loadPack(data);
    return { packageId: pack.id, credits: pack.credits, amount: pack.price_brl };
  });

async function loadPackLegacy(packageId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: pkg } = await supabaseAdmin
    .from("nexora_credit_packages")
    .select("id,name,credits,price_brl")
    .eq("id", packageId)
    .eq("active", true)
    .maybeSingle();
  if (!pkg) throw new Error("Pacote não encontrado");
  return pkg as { id: string; name: string; credits: number; price_brl: number };
}

/**
 * Abre (ou reaproveita) a compra pendente do mesmo pacote.
 * Evita criar pedidos órfãos e cobranças duplicadas em cliques repetidos.
 */
async function openPurchase(userId: string, pkg: CreditPack) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const { data: reuse } = await supabaseAdmin
    .from("nexora_credit_purchases")
    .select("id")
    .eq("user_id", userId)
    .eq("credits", pkg.credits)
    .eq("amount", pkg.price_brl)
    .eq("status", "pending")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (reuse?.id) return reuse.id as string;
  const { data, error } = await supabaseAdmin
    .from("nexora_credit_purchases")
    .insert({ user_id: userId, package_id: pkg.id, credits: pkg.credits, amount: pkg.price_brl, status: "pending", method: "pix" })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id as string;
}


/** Credita o pacote comprado (idempotente). */
async function settleCreditPurchase(purchaseId: string, paymentId: string, method: string | null) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: upd } = await supabaseAdmin
    .from("nexora_credit_purchases")
    .update({ status: "paid", mp_payment_id: String(paymentId), method, paid_at: new Date().toISOString() })
    .eq("id", purchaseId)
    .neq("status", "paid")
    .select("user_id,credits")
    .maybeSingle();
  if (!upd) return false;
  const { grantPurchasedCredits } = await import("@/lib/credit-engine/engine.server");
  await grantPurchasedCredits({
    userId: upd.user_id,
    amount: upd.credits,
    externalRef: `mp-purchase:${purchaseId}`,
    description: `Compra de ${upd.credits} créditos`,
    metadata: { provider: "mercadopago", paymentId: String(paymentId), method },
  });
  return true;
}

export const createCreditPix = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((data: unknown) => creditQuoteSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { userId, claims } = context;
    const email = (claims as { email?: string })?.email ?? "";
    const origin = process.env.PUBLIC_SITE_URL ?? "https://mynexora.org";
    const pkg = await loadPack(data);
    const purchaseId = await openPurchase(userId, pkg);
    const json = await mpPay({
      transaction_amount: Number(pkg.price_brl),
      description: `${pkg.name} — ${pkg.credits} créditos Nexora`,
      payment_method_id: "pix",
      external_reference: `credits:${purchaseId}`,
      notification_url: `${origin}/api/public/webhooks/mp`,
      payer: { email },
    });
    const tx = json["point_of_interaction"]?.transaction_data ?? {};
    return {
      paymentId: String(json["id"]),
      status: String(json["status"] ?? "pending"),
      qrCodeBase64: (tx.qr_code_base64 as string | undefined) ?? null,
      qrCode: (tx.qr_code as string | undefined) ?? null,
      amount: Number(pkg.price_brl),
      credits: pkg.credits,
      expiresAt: (json["date_of_expiration"] as string | undefined) ?? null,
    };
  });

export const payCreditWithCard = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: {
    packageId: string;
    cardTokenId: string;
    paymentMethodId: string;
    installments?: number;
    docNumber: string;
    issuerId?: string;
    deviceId?: string;
    holderName?: string;
  }) => d)
  .handler(async ({ data, context }) => {
    const { userId, claims } = context;
    const email = (claims as { email?: string })?.email ?? "";
    const origin = process.env.PUBLIC_SITE_URL ?? "https://mynexora.org";
    const pkg = await loadPackLegacy(data.packageId);
    const purchaseId = await openPurchase(userId, pkg);
    const { payerInfo, logPaymentAttempt, friendlyRejection } = await import("@/lib/billing/mp-charge.server");
    const who = payerInfo({ email, holderName: data.holderName, docNumber: data.docNumber });
    const label = `${pkg.name} — ${pkg.credits} créditos Nexora`;
    const json = await mpPay({
      transaction_amount: Number(pkg.price_brl),
      description: label,
      statement_descriptor: "NEXORA",
      token: data.cardTokenId,
      payment_method_id: data.paymentMethodId,
      ...(data.issuerId ? { issuer_id: data.issuerId } : {}),
      installments: data.installments ?? 1,
      external_reference: `credits:${purchaseId}`,
      notification_url: `${origin}/api/public/webhooks/mp`,
      capture: true,
      three_d_secure_mode: "optional",
      metadata: { user_id: userId, purchase_id: purchaseId },
      additional_info: {
        items: [{
          id: String(pkg.id), title: `${pkg.credits} créditos Nexora`, description: label,
          quantity: 1, unit_price: Number(pkg.price_brl), category_id: "services",
        }],
        payer: who.additionalPayer,
      },
      payer: who.payer,
    }, data.deviceId, `credits:${purchaseId}:${data.cardTokenId}`);
    const status = String(json["status"] ?? "");
    const detail = String(json["status_detail"] ?? "");
    await logPaymentAttempt(userId, json, label);
    if (status === "approved") {
      await settleCreditPurchase(purchaseId, String(json["id"]), String(json["payment_method_id"] ?? "card"));
    }
    return {
      paymentId: String(json["id"]),
      status,
      detail,
      message: friendlyRejection(detail, status),
      threeDsUrl: (json["three_ds_info"]?.external_resource_url as string | undefined) ?? null,
    };

  });


export const checkCreditPayment = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { paymentId: string }) => d)
  .handler(async ({ data, context }) => {
    const token = process.env.MP_ACCESS_TOKEN;
    if (!token) return { status: "unknown", credited: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(data.paymentId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = (await res.json()) as Record<string, any>;
    const status = String(json["status"] ?? "unknown");
    const ref = String(json["external_reference"] ?? "");
    if (status !== "approved" || !ref.startsWith("credits:")) return { status, credited: false };
    const purchaseId = ref.slice("credits:".length);
    const { data: own } = await supabaseAdmin
      .from("nexora_credit_purchases")
      .select("user_id")
      .eq("id", purchaseId)
      .maybeSingle();
    if (!own || own.user_id !== context.userId) return { status, credited: false };
    const credited = await settleCreditPurchase(
      purchaseId,
      String(json["id"]),
      String(json["payment_method_id"] ?? "pix"),
    );
    return { status, credited };
  });
