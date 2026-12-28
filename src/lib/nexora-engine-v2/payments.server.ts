import { deriveKeys, encryptValue, decryptValue } from "@/lib/vault/crypto";
import type { PayProvider } from "./payments";

const keys = (appId: string) => deriveKeys(process.env["NEXORA_VAULT_MASTER_KEY"] ?? "", `pay:${appId}`);
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

async function call(p: PayProvider, secret: string, path: string, init: RequestInit = {}) {
  const base = { mercadopago: "https://api.mercadopago.com", stripe: "https://api.stripe.com", asaas: secret.includes("_hmlg_") ? "https://api-sandbox.asaas.com" : "https://api.asaas.com" }[p];
  const h = new Headers(init.headers);
  if (p === "asaas") h.set("access_token", secret); else h.set("Authorization", `Bearer ${secret}`);
  if (p === "asaas") h.set("User-Agent", "Nexora");
  const r = await fetch(base + path, { ...init, headers: h });
  const body = (await r.json().catch(() => ({}))) as Record<string, any>;
  return { ok: r.ok, status: r.status, body };
}

/** Teste real: consulta a conta no provedor com a chave informada. */
export async function verifyPaymentKeyV2(p: PayProvider, secret: string): Promise<{ ok: boolean; label?: string; error?: string }> {
  try {
    const r = p === "mercadopago" ? await call(p, secret, "/users/me") : p === "stripe" ? await call(p, secret, "/v1/account") : await call(p, secret, "/v3/myAccount");
    if (!r.ok) return { ok: false, error: r.status === 401 || r.status === 403 ? "a chave foi recusada pelo provedor (inválida, expirada ou sem permissão)" : `o provedor respondeu com erro ${r.status}` };
    const b = r.body;
    return { ok: true, label: String(b.email ?? b.nickname ?? b.business_profile?.name ?? b.name ?? "").slice(0, 80) || undefined };
  } catch { return { ok: false, error: "não foi possível falar com o provedor agora" }; }
}

// Token cifrado guarda a chave secreta e, opcionalmente, a Public Key ({"s","pk"}); texto puro = formato antigo.
const pack = (secret: string, pk?: string | null) => (pk ? JSON.stringify({ s: secret, pk }) : secret);
function unpack(raw: string): { s: string; pk: string | null } {
  if (raw.startsWith("{")) { try { const j = JSON.parse(raw) as { s?: string; pk?: string }; return { s: String(j.s ?? ""), pk: j.pk ?? null }; } catch { /* formato antigo */ } }
  return { s: raw, pk: null };
}

export async function savePaymentConfigV2(appId: string, ownerId: string, p: PayProvider | "none", secret: string | null, label?: string, publicKey?: string | null) {
  const sb = await admin();
  const prev = secret && p === "mercadopago" && !publicKey ? await getPaymentConfigV2(appId).catch(() => null) : null;
  const pk = publicKey ?? (prev?.provider === "mercadopago" ? prev.publicKey : null);
  const token = secret ? await encryptValue(await keys(appId), pack(secret, p === "mercadopago" ? pk : null)) : null;
  await sb.from("nx_app_payment_configs" as never).upsert({ app_id: appId, owner_id: ownerId, provider: p, secret_token: token, status: p === "none" ? "declined" : "verified", account_label: label ?? null, verified_at: new Date().toISOString(), updated_at: new Date().toISOString() } as never);
}

/** Guarda a Public Key do Mercado Pago junto da chave já verificada (sem trocar a conta). */
export async function savePublicKeyV2(appId: string, publicKey: string): Promise<boolean> {
  const cfg = await getPaymentConfigV2(appId);
  if (!cfg || cfg.provider !== "mercadopago" || !cfg.secret) return false;
  const sb = await admin();
  const token = await encryptValue(await keys(appId), pack(cfg.secret, publicKey));
  const { error } = await sb.from("nx_app_payment_configs" as never).update({ secret_token: token, updated_at: new Date().toISOString() } as never).eq("app_id", appId);
  return !error;
}

export async function getPaymentConfigV2(appId: string): Promise<{ provider: PayProvider | "none"; secret: string | null; publicKey: string | null; status: string } | null> {
  const sb = await admin();
  const { data } = await sb.from("nx_app_payment_configs" as never).select("provider,secret_token,status").eq("app_id", appId).maybeSingle();
  const row = data as { provider: PayProvider | "none"; secret_token: string | null; status: string } | null;
  if (!row) return null;
  const u = row.secret_token ? unpack(String(await decryptValue(await keys(appId), row.secret_token))) : null;
  return { provider: row.provider, secret: u?.s || null, publicKey: u?.pk ?? null, status: row.status };
}

/** Checkout transparente (Mercado Pago): Pix ou cartão tokenizado no navegador; valor sempre do pedido no banco. */
export async function chargeTransparentV2(opts: { appId: string; orderId: string; method: "pix" | "card"; email: string; cpf: string; token?: string; paymentMethodId?: string; installments?: number; issuerId?: string; origin: string }): Promise<{ status: string; detail?: string; pix?: { code: string; img: string } }> {
  const cfg = await getPaymentConfigV2(opts.appId);
  if (!cfg || cfg.provider !== "mercadopago" || !cfg.secret || cfg.status !== "verified") throw new Error("pagamento transparente indisponível");
  const sb = await admin();
  const { data: o } = await sb.from("nx_app_orders" as never).select("id,total,status,items").eq("id", opts.orderId).eq("app_id", opts.appId).maybeSingle();
  const order = o as { id: string; total: number; status: string; items: Array<{ name: string }> } | null;
  if (!order) throw new Error("pedido não encontrado");
  if (order.status !== "Aguardando pagamento") return { status: order.status === "Pago" ? "approved" : "closed" };
  const body: Record<string, unknown> = {
    transaction_amount: Math.round(Number(order.total) * 100) / 100,
    description: (order.items ?? []).map((i) => i.name).join(", ").slice(0, 120) || "Pedido",
    external_reference: order.id,
    notification_url: `${opts.origin}/api/public/app-pay?webhook=1&app=${encodeURIComponent(opts.appId)}`,
    payer: { email: opts.email, identification: { type: "CPF", number: opts.cpf } },
  };
  if (opts.method === "pix") body.payment_method_id = "pix";
  else { body.token = opts.token; body.payment_method_id = opts.paymentMethodId; body.installments = opts.installments ?? 1; if (opts.issuerId) body.issuer_id = opts.issuerId; }
  const r = await call("mercadopago", cfg.secret, "/v1/payments", { method: "POST", headers: { "Content-Type": "application/json", "X-Idempotency-Key": `${order.id}-${opts.method}-${opts.token ?? "pix"}`.slice(0, 120) }, body: JSON.stringify(body) });
  if (!r.ok) return { status: "rejected", detail: String(r.body?.message ?? "pagamento recusado").slice(0, 160) };
  await sb.from("nx_app_orders" as never).update({ pay_ref: String(r.body.id) } as never).eq("id", order.id);
  if (r.body.status === "approved") await confirmFromWebhookV2(opts.appId, { type: "payment", data: { id: r.body.id } });
  const tx = r.body.point_of_interaction?.transaction_data;
  return { status: String(r.body.status), detail: String(r.body.status_detail ?? ""), pix: tx?.qr_code ? { code: String(tx.qr_code), img: String(tx.qr_code_base64 ?? "") } : undefined };
}

/** Cria a cobrança na conta do dono do app e devolve o link de pagamento. */
export async function createCheckoutV2(opts: { appId: string; orderId: string; title: string; total: number; email: string | null; origin: string; returnUrl: string }): Promise<{ url: string; ref: string }> {
  const cfg = await getPaymentConfigV2(opts.appId);
  if (!cfg || cfg.provider === "none" || !cfg.secret || cfg.status !== "verified") throw new Error("pagamento não configurado");
  const hook = `${opts.origin}/api/public/app-pay?webhook=1&app=${encodeURIComponent(opts.appId)}`;
  const value = Math.round(opts.total * 100) / 100;
  if (cfg.provider === "mercadopago") {
    const r = await call("mercadopago", cfg.secret, "/checkout/preferences", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: [{ title: opts.title, quantity: 1, unit_price: value, currency_id: "BRL" }], external_reference: opts.orderId, notification_url: hook, back_urls: { success: opts.returnUrl, failure: opts.returnUrl, pending: opts.returnUrl }, auto_return: "approved", payer: opts.email ? { email: opts.email } : undefined }) });
    if (!r.ok) throw new Error("Mercado Pago recusou a cobrança");
    return { url: String(r.body.init_point), ref: String(r.body.id) };
  }
  if (cfg.provider === "stripe") {
    const f = new URLSearchParams({ mode: "payment", success_url: opts.returnUrl, cancel_url: opts.returnUrl, client_reference_id: opts.orderId, "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "brl", "line_items[0][price_data][unit_amount]": String(Math.round(value * 100)), "line_items[0][price_data][product_data][name]": opts.title.slice(0, 200) });
    if (opts.email) f.set("customer_email", opts.email);
    const r = await call("stripe", cfg.secret, "/v1/checkout/sessions", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: f });
    if (!r.ok) throw new Error("Stripe recusou a cobrança");
    return { url: String(r.body.url), ref: String(r.body.id) };
  }
  const r = await call("asaas", cfg.secret, "/v3/paymentLinks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: opts.title.slice(0, 100), billingType: "UNDEFINED", chargeType: "DETACHED", value, dueDateLimitDays: 3, externalReference: opts.orderId, callback: { successUrl: opts.returnUrl, autoRedirect: true } }) });
  if (!r.ok) throw new Error("Asaas recusou a cobrança");
  return { url: String(r.body.url), ref: String(r.body.id) };
}

/** Webhook: nunca confia no corpo — reconsulta o pagamento no provedor com a chave do dono. */
export async function confirmFromWebhookV2(appId: string, body: Record<string, any>): Promise<string> {
  const cfg = await getPaymentConfigV2(appId);
  if (!cfg || !cfg.secret || cfg.provider === "none") return "ignored";
  const sb = await admin();
  let orderId: string | null = null; let ref: string | null = null; let paid = false;
  if (cfg.provider === "mercadopago") {
    const id = body?.data?.id ?? (body?.type === "payment" ? body?.id : null);
    if (!id) return "ignored";
    const r = await call("mercadopago", cfg.secret, `/v1/payments/${encodeURIComponent(String(id))}`);
    orderId = r.body.external_reference ?? null; paid = r.ok && r.body.status === "approved";
  } else if (cfg.provider === "stripe") {
    const id = body?.data?.object?.id;
    if (!id || !String(id).startsWith("cs_")) return "ignored";
    const r = await call("stripe", cfg.secret, `/v1/checkout/sessions/${encodeURIComponent(String(id))}`);
    ref = String(id); orderId = r.body.client_reference_id ?? null; paid = r.ok && r.body.payment_status === "paid";
  } else {
    const id = body?.payment?.id;
    if (!id) return "ignored";
    const r = await call("asaas", cfg.secret, `/v3/payments/${encodeURIComponent(String(id))}`);
    orderId = r.body.externalReference ?? null; ref = r.body.paymentLink ?? null; paid = r.ok && ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"].includes(r.body.status);
  }
  if (!paid) return "not_paid";
  if (!orderId && !ref) return "ignored";
  // Só transita de "Aguardando pagamento": evita baixa de estoque e aviso duplicados.
  let q = sb.from("nx_app_orders" as never).update({ status: "Pago", updated_at: new Date().toISOString() } as never).eq("app_id", appId).eq("status", "Aguardando pagamento");
  q = orderId ? q.eq("id", orderId) : q.eq("pay_ref", ref as string);
  const { data: rows, error } = await q.select("id,total,items,buyer_email");
  if (error) return "error";
  const o = (rows as Array<{ id: string; total: number; items: Array<{ name: string }>; buyer_email: string | null }> | null)?.[0];
  if (o) {
    const { dispatchAppWebhook } = await import("@/lib/app-webhooks.server");
    await dispatchAppWebhook(appId, "order.paid", { order_id: o.id, total: Number(o.total), items: (o.items ?? []).map((i) => i.name), buyer_email: o.buyer_email });
  }
  return "paid";
}
