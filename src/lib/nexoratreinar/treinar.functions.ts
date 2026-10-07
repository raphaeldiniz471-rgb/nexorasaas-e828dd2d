import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const MP = "https://api.mercadopago.com";
const PRICE = 50;

async function markPaidIfApproved(paymentId: string): Promise<boolean> {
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
export { markPaidIfApproved as _ntMarkPaid };

export const ntCreateCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const token = process.env["TREINAR_MP_ACCESS_TOKEN"];
    if (!token) throw new Error("Pagamento indisponível no momento.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: pay, error } = await supabaseAdmin.from("nt_payments").insert({ user_id: context.userId, amount: PRICE }).select("id").single();
    if (error || !pay) throw new Error("Não foi possível iniciar o pagamento.");
    const origin = new URL(getRequest().url).origin;
    const back = `${origin}/nexoratreinar?pago=1`;
    const email = (context.claims as any)?.email;
    const r = await fetch(`${MP}/checkout/preferences`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ title: "Nexora Treinar — Plano Vitalício IA", quantity: 1, unit_price: PRICE, currency_id: "BRL" }],
        external_reference: pay.id,
        notification_url: `${origin}/api/public/treinar-webhook`,
        back_urls: { success: back, failure: back, pending: back },
        auto_return: "approved",
        payer: email ? { email } : undefined,
      }),
    });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok || !j.init_point) { console.error("[treinar mp]", r.status, j?.message); throw new Error("O Mercado Pago recusou a criação do pagamento."); }
    return { url: String(j.init_point) };
  });

export const ntConfirmPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { paymentId: string }) => ({ paymentId: String(d.paymentId).replace(/\D/g, "").slice(0, 30) }))
  .handler(async ({ data }) => ({ ok: data.paymentId ? await markPaidIfApproved(data.paymentId) : false }));

export const ntEvaluatePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { dataUrl: string; weight?: number }) => {
    if (!/^data:image\/(png|jpe?g|webp);base64,/.test(d.dataUrl) || d.dataUrl.length > 7_000_000) throw new Error("Envie uma foto JPG/PNG de até 5 MB.");
    return { dataUrl: d.dataUrl, weight: d.weight ? Number(d.weight) : undefined };
  })
  .handler(async ({ data, context }) => {
    const { data: prof } = await context.supabase.from("nt_profiles").select("*").eq("user_id", context.userId).maybeSingle();
    if (!prof?.premium) throw new Error("A avaliação por foto é exclusiva do plano.");
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) throw new Error("Avaliação indisponível no momento.");
    const prompt = `Você é um treinador e nutricionista esportivo. Avalie a foto corporal do aluno de forma respeitosa e prática, em português.
Dados: ${prof.age} anos, ${prof.height_cm} cm, ${data.weight ?? prof.weight_kg} kg, nível ${prof.level}, objetivo ${prof.goal}, treina ${prof.days_per_week}x/semana.
Responda com seções curtas: 1) Pontos fortes visíveis 2) Pontos a melhorar 3) Ajustes no treino 4) Ajustes na dieta 5) Meta para as próximas 4 semanas. Não faça diagnóstico médico. Se a foto não mostrar o corpo, diga isso e peça outra.`;
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", "Lovable-API-Key": key },
      body: JSON.stringify({ model: "google/gemini-3.7-flash", messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: data.dataUrl } }] }] }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(res.status === 429 ? "Muitas avaliações agora, tente em instantes." : "Não foi possível avaliar a foto.");
    const j: any = await res.json();
    const feedback = String(j?.choices?.[0]?.message?.content ?? "").trim();
    if (!feedback) throw new Error("Não foi possível avaliar a foto.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("nt_evaluations").insert({ user_id: context.userId, feedback, weight_kg: data.weight ?? null });
    return { feedback };
  });
