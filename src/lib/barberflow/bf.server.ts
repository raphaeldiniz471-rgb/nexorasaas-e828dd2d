const MP = "https://api.mercadopago.com";
export const BF_PRICE = 29.9;

// Reconsulta o pagamento na API do Mercado Pago (nunca confia no retorno do navegador) e ativa o PRO só se aprovado.
export async function bfSyncPayment(paymentId: string): Promise<string | null> {
  const token = process.env["BARBERFLOW_MP_ACCESS_TOKEN"];
  if (!token) return null;
  const r = await fetch(`${MP}/v1/payments/${encodeURIComponent(paymentId)}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const p: any = await r.json();
  const ref = String(p.external_reference ?? "");
  if (!ref) return null;
  const map: Record<string, string> = { approved: "aprovado", pending: "pendente", in_process: "pendente", rejected: "recusado", cancelled: "cancelado", refunded: "cancelado", charged_back: "cancelado" };
  const status = map[p.status] ?? "pendente";
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const { data: pay } = await db.from("bf_payments").select("id,user_id,status").eq("id", ref).maybeSingle();
  if (!pay) return null;
  if (pay.status === "aprovado") return "aprovado"; // idempotente: webhook duplicado não estende de novo
  await db.from("bf_payments").update({ status, provider_ref: String(p.id), updated_at: new Date().toISOString() }).eq("id", pay.id);
  if (status === "aprovado" && Number(p.transaction_amount) >= BF_PRICE) {
    const now = new Date();
    const { data: sub } = await db.from("bf_subscriptions").select("*").eq("user_id", pay.user_id).maybeSingle();
    const base = sub?.next_billing && new Date(sub.next_billing) > now ? new Date(sub.next_billing) : now;
    base.setDate(base.getDate() + 30);
    await db.from("bf_subscriptions").upsert({ user_id: pay.user_id, status: "ativa", started_at: sub?.started_at ?? now.toISOString(), next_billing: base.toISOString(), canceled_at: null });
  }
  return status;
}
