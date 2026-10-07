const MP = "https://api.mercadopago.com";
const PRICE = 50;

export async function markPaidIfApproved(paymentId: string): Promise<boolean> {
  const token = process.env["TREINAR_MP_ACCESS_TOKEN"];
  if (!token) return false;
  const r = await fetch(`${MP}/v1/payments/${encodeURIComponent(paymentId)}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) return false;
  const p: any = await r.json();
  const ref = String(p.external_reference ?? "");
  if (p.status !== "approved" || Number(p.transaction_amount) < PRICE || !ref) return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: pay } = await supabaseAdmin.from("nt_payments").select("id,user_id").eq("id", ref).maybeSingle();
  if (!pay) return false;
  await supabaseAdmin.from("nt_payments").update({ status: "approved", provider_ref: String(p.id) }).eq("id", pay.id);
  await supabaseAdmin.from("nt_profiles").update({ premium: true, premium_at: new Date().toISOString() }).eq("user_id", pay.user_id);
  return true;
}
