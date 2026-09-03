/**
 * NEXORA — CHECKOUT DE DOMÍNIOS (Pix + cartão, sem sair da Nexora).
 *
 * O domínio só é registrado e conectado ao site depois do pagamento aprovado.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

const origin = () => process.env["PUBLIC_SITE_URL"] ?? "https://mynexora.org";

async function mpPay(body: unknown, deviceId?: string) {
  const token = process.env["MP_ACCESS_TOKEN"];
  if (!token) throw new Error("Pagamentos indisponíveis no momento.");
  const res = await fetch("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": crypto.randomUUID(),
      ...(deviceId ? { "X-Device-Session-Id": deviceId } : {}),
    },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as Record<string, any>;
  if (!res.ok) throw new Error(json?.["message"] || "Falha ao processar pagamento");
  return json;
}

/** Carrega o pedido do usuário e valida que ainda está aguardando pagamento. */
async function loadOpenOrder(supabase: any, userId: string, orderId: string) {
  const { data } = await supabase
    .from("domain_orders")
    .select("id,domain,amount_cents,currency,payment_status,status,years")
    .eq("id", orderId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) throw new Error("Pedido não encontrado.");
  if (data.payment_status === "paid") throw new Error("Este pedido já foi pago.");
  return data as { id: string; domain: string; amount_cents: number; years: number };
}

export const createDomainPix = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context as any;
    const order = await loadOpenOrder(supabase, userId, data.orderId);
    const amount = Number((order.amount_cents / 100).toFixed(2));
    const json = await mpPay({
      transaction_amount: amount,
      description: `Domínio ${order.domain} — ${order.years} ano(s)`,
      payment_method_id: "pix",
      external_reference: `domain:${order.id}`,
      notification_url: `${origin()}/api/public/webhooks/mp`,
      payer: { email: (claims as { email?: string })?.email ?? "" },
    });
    const tx = json["point_of_interaction"]?.transaction_data ?? {};
    return {
      paymentId: String(json["id"]),
      status: String(json["status"] ?? "pending"),
      qrCodeBase64: (tx.qr_code_base64 as string | undefined) ?? null,
      qrCode: (tx.qr_code as string | undefined) ?? null,
      amount,
    };
  });

export const payDomainWithCard = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: {
    orderId: string;
    cardTokenId: string;
    paymentMethodId: string;
    installments?: number;
    docNumber: string;
    issuerId?: string;
    deviceId?: string;
    holderName?: string;
  }) => d)
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context as any;
    const order = await loadOpenOrder(supabase, userId, data.orderId);
    const amount = Number((order.amount_cents / 100).toFixed(2));
    const parts = (data.holderName ?? "").trim().split(/\s+/).filter(Boolean);
    const json = await mpPay({
      transaction_amount: amount,
      description: `Domínio ${order.domain}`,
      statement_descriptor: "NEXORA",
      token: data.cardTokenId,
      payment_method_id: data.paymentMethodId,
      ...(data.issuerId ? { issuer_id: data.issuerId } : {}),
      installments: data.installments ?? 1,
      external_reference: `domain:${order.id}`,
      notification_url: `${origin()}/api/public/webhooks/mp`,
      capture: true,
      three_d_secure_mode: "optional",
      metadata: { ...(data.deviceId ? { device_id: data.deviceId } : {}), user_id: userId, order_id: order.id },
      payer: {
        email: (claims as { email?: string })?.email ?? "",
        ...(parts.length ? { first_name: parts[0], last_name: parts.slice(1).join(" ") || parts[0] } : {}),
        identification: { type: "CPF", number: data.docNumber.replace(/\D/g, "") },
      },
    }, data.deviceId);
    const status = String(json["status"] ?? "");
    if (status === "approved") {
      const { settleDomainOrder } = await import("./domains/order-settlement.server");
      await settleDomainOrder({ orderId: order.id, paymentId: String(json["id"]), method: "credit_card" });
    }
    return {
      paymentId: String(json["id"]),
      status,
      detail: String(json["status_detail"] ?? ""),
      threeDsUrl: (json["three_ds_info"]?.external_resource_url as string | undefined) ?? null,
    };
  });

/** Consulta o pagamento e, quando aprovado, registra + conecta o domínio. */
export const checkDomainPayment = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ paymentId: z.string().min(3).max(60) }).parse(d))
  .handler(async ({ data, context }) => {
    const token = process.env["MP_ACCESS_TOKEN"];
    if (!token) return { status: "unknown", connected: false };
    const { supabase, userId } = context as any;
    const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(data.paymentId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = (await res.json()) as Record<string, any>;
    const status = String(json["status"] ?? "unknown");
    const ref = String(json["external_reference"] ?? "");
    if (status !== "approved" || !ref.startsWith("domain:")) return { status, connected: false };
    const orderId = ref.slice("domain:".length);
    const { data: owned } = await supabase
      .from("domain_orders")
      .select("id")
      .eq("id", orderId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!owned) return { status, connected: false };
    const { settleDomainOrder } = await import("./domains/order-settlement.server");
    const r = await settleDomainOrder({
      orderId,
      paymentId: String(json["id"] ?? data.paymentId),
      method: (json["payment_method_id"] as string | undefined) ?? null,
    });
    return { status, connected: r.settled || r.reason === "already_settled" };
  });
