// Server-only helper for processing payment gateway webhooks.
// Handles signature verification, idempotency, and sale upsert.
import { createHmac, timingSafeEqual } from 'crypto';
import { supabaseAdmin } from '@/integrations/supabase/client.server';

export type NormalizedSale = {
  external_id: string;
  event_id: string;
  event_type?: string;
  status: 'paid' | 'pending' | 'refused' | 'refunded' | 'chargeback';
  amount: number;
  product_name: string;
  customer_name?: string;
  customer_email?: string;
  payment_method?: string;
  occurred_at?: string;
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': '*',
};

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });
}

export function optionsResponse() {
  return new Response(null, { status: 204, headers: CORS });
}

/**
 * Log a webhook validation failure to security_events and return an error response.
 * NEVER logs the raw body, secret, or signature — only the reason + safe metadata.
 */
export async function rejectWebhook(
  gatewayName: string,
  gatewayId: string,
  userId: string | null,
  reason:
    | 'missing_signature'
    | 'invalid_signature'
    | 'stale_signature'
    | 'secret_not_configured'
    | 'invalid_hottok'
    | 'invalid_api_key'
    | 'invalid_chave'
    | 'unknown_gateway'
    | 'invalid_json',
  meta: Record<string, unknown> = {},
) {
  try {
    await supabaseAdmin.from('security_events').insert({
      actor_id: null,
      target_user_id: userId,
      event: 'payment_webhook.rejected',
      severity:
        reason === 'unknown_gateway' || reason === 'invalid_json' ? 'info' : 'warning',
      metadata: { gateway: gatewayName, gateway_id: gatewayId, reason, ...meta },
    });
  } catch {
    // never let audit-logging failures break webhook flow
  }
  const status = reason === 'unknown_gateway' ? 404 : reason === 'invalid_json' ? 400 : 401;
  return jsonResponse({ error: reason }, status);
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  try {
    return timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

export function hmacHex(secret: string, payload: string, algo: 'sha256' | 'sha1' = 'sha256') {
  return createHmac(algo, secret).update(payload).digest('hex');
}

export async function loadGateway(gatewayId: string, expectedProvider: string) {
  const { data, error } = await supabaseAdmin
    .from('payment_gateways')
    .select('id, user_id, provider, webhook_secret, access_token')
    .eq('id', gatewayId)
    .eq('provider', expectedProvider)
    .maybeSingle();
  if (error || !data) return null;
  return data;
}

/** Record event; returns false if duplicate (already processed). */
export async function recordEvent(
  userId: string,
  gateway: string,
  eventId: string,
  eventType: string | undefined,
  payload: unknown,
): Promise<boolean> {
  const { error } = await supabaseAdmin.from('payment_webhook_events').insert({
    user_id: userId,
    gateway,
    event_id: eventId,
    event_type: eventType,
    payload: payload as never,
  });
  if (error) {
    // 23505 = unique_violation → duplicate event, safe to ignore
    if ((error as { code?: string }).code === '23505') return false;
    throw error;
  }
  return true;
}

export async function upsertSale(userId: string, gateway: string, sale: NormalizedSale) {
  const row = {
    user_id: userId,
    gateway,
    external_id: sale.external_id,
    status: sale.status,
    amount: sale.amount,
    product_name: sale.product_name,
    customer_name: sale.customer_name ?? null,
    customer_email: sale.customer_email ?? null,
    payment_method: sale.payment_method ?? null,
    occurred_at: sale.occurred_at ?? new Date().toISOString(),
  };
  // Try update first; insert if no matching external_id row exists.
  const { data: existing } = await supabaseAdmin
    .from('payment_sales')
    .select('id')
    .eq('user_id', userId)
    .eq('gateway', gateway)
    .eq('external_id', sale.external_id)
    .maybeSingle();
  if (existing?.id) {
    await supabaseAdmin.from('payment_sales').update(row).eq('id', existing.id);
  } else {
    await supabaseAdmin.from('payment_sales').insert(row);
  }
}

export function mapStatus(raw: string | undefined | null): NormalizedSale['status'] {
  const s = (raw ?? '').toLowerCase();
  if (['paid', 'approved', 'completed', 'complete', 'succeeded', 'success', 'authorized'].includes(s)) return 'paid';
  if (['refunded', 'refund'].includes(s)) return 'refunded';
  if (['chargeback', 'disputed'].includes(s)) return 'chargeback';
  if (['refused', 'failed', 'declined', 'canceled', 'cancelled', 'rejected'].includes(s)) return 'refused';
  return 'pending';
}
