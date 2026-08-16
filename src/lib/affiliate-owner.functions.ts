import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

/** Centro completo de gestão de afiliados (Owner). */
export const ownerAffiliateCenter = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const core = await import("@/lib/affiliate-core.server");
    await core.ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: admins }, { data: conversions }, { data: ledger }, { data: payouts }, { data: proofs }, { data: audit }] =
      await Promise.all([
        supabaseAdmin.from("affiliate_admins").select("*").order("created_at"),
        supabaseAdmin.from("affiliate_conversions").select("*").order("submitted_at", { ascending: false }).limit(500),
        supabaseAdmin.from("commission_ledger").select("*").order("created_at", { ascending: false }).limit(1000),
        supabaseAdmin.from("payout_requests").select("*").order("requested_at", { ascending: false }).limit(200),
        supabaseAdmin.from("conversion_proofs").select("*").order("created_at", { ascending: false }).limit(500),
        supabaseAdmin.from("affiliate_audit_logs").select("*").order("created_at", { ascending: false }).limit(300),
      ]);

    const convs = conversions ?? [];
    const led = ledger ?? [];
    const rows = (admins ?? []).map((a) => {
      const mine = convs.filter((c) => c.affiliate_id === a.id);
      const approved = mine.filter((c) => c.status === "APPROVED" || c.status === "PAID_OUT");
      const myLedger = led.filter((l) => l.affiliate_id === a.id);
      const sum = (t: string) => myLedger.filter((l) => l.type === t).reduce((s, l) => s + l.amount_cents, 0);
      return {
        ...a,
        conversions: mine.length,
        approved: approved.length,
        pending: mine.filter((c) => ["SUBMITTED", "AI_REVIEW", "PENDING_OWNER_REVIEW", "FRAUD_REVIEW"].includes(c.status)).length,
        rejected: mine.filter((c) => ["REJECTED", "DUPLICATE"].includes(c.status)).length,
        revenue_cents: approved.reduce((s, c) => s + c.sale_amount_cents, 0),
        commission_cents: sum("SALE_APPROVED"),
        paid_cents: -sum("PAYOUT_PAID"),
        available_cents: myLedger.reduce((s, l) => s + l.amount_cents, 0),
        approval_rate: mine.length ? Math.round((approved.length / mine.length) * 100) : 0,
      };
    });

    return {
      affiliates: rows,
      conversions: convs,
      proofs: proofs ?? [],
      payouts: payouts ?? [],
      ledger: led,
      audit: audit ?? [],
      totals: {
        admins: rows.length,
        conversions: convs.length,
        pending: convs.filter((c) => c.status === "PENDING_OWNER_REVIEW").length,
        approved: convs.filter((c) => c.status === "APPROVED" || c.status === "PAID_OUT").length,
        rejected: convs.filter((c) => ["REJECTED", "DUPLICATE"].includes(c.status)).length,
        fraud: convs.filter((c) => c.status === "FRAUD_REVIEW").length,
        payouts_pending: (payouts ?? []).filter((p) => p.status === "REQUESTED" || p.status === "PROCESSING").length,
        commission_cents: rows.reduce((s, r) => s + r.commission_cents, 0),
      },
    };
  });

/** Decisão do Owner — única forma de creditar comissão. */
export const ownerDecideConversion = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { conversionId: string; action: "APPROVE" | "REJECT" | "REVIEW" | "FRAUD"; reason?: string }) => d)
  .handler(async ({ data, context }) => {
    const core = await import("@/lib/affiliate-core.server");
    await core.ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: conv } = await supabaseAdmin
      .from("affiliate_conversions").select("*").eq("id", data.conversionId).maybeSingle();
    if (!conv) throw new Error("Conversão não encontrada");
    if (conv.status === "PAID_OUT") throw new Error("Conversão já paga — imutável.");

    const now = new Date().toISOString();
    if (data.action === "APPROVE") {
      if (conv.status === "APPROVED") return { ok: true };
      const { commissionCents } = core.officialCommissionCents(conv.plan_id);
      await supabaseAdmin.from("affiliate_conversions")
        .update({ status: "APPROVED", approved_at: now, rejection_reason: null, commission_amount_cents: commissionCents })
        .eq("id", conv.id);
      await core.ledgerWrite({
        affiliateId: conv.affiliate_id, conversionId: conv.id, type: "SALE_APPROVED",
        amountCents: commissionCents, period: conv.period,
        description: `Comissão aprovada — ${conv.customer_reference}`,
      });
    } else if (data.action === "REJECT") {
      await supabaseAdmin.from("affiliate_conversions")
        .update({ status: "REJECTED", rejected_at: now, rejection_reason: data.reason ?? "Rejeitado pelo Owner" })
        .eq("id", conv.id);
    } else if (data.action === "REVIEW") {
      await supabaseAdmin.from("affiliate_conversions")
        .update({ status: "PENDING_OWNER_REVIEW", rejection_reason: data.reason ?? null }).eq("id", conv.id);
    } else {
      await supabaseAdmin.from("affiliate_conversions")
        .update({ status: "FRAUD_REVIEW", rejection_reason: data.reason ?? "Suspeita de fraude" }).eq("id", conv.id);
    }

    await core.auditLog({
      affiliateId: conv.affiliate_id, actorId: context.userId,
      action: data.action === "APPROVE" ? "SALE_APPROVED" : data.action === "REJECT" ? "SALE_REJECTED" : data.action === "FRAUD" ? "FRAUD_DETECTED" : "REVIEW_REQUESTED",
      entityType: "conversion", entityId: conv.id,
      metadata: { previous_status: conv.status, reason: data.reason ?? null },
    });
    return { ok: true };
  });

export const ownerUpdatePayout = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { payoutId: string; status: "PROCESSING" | "PAID" | "REJECTED" }) => d)
  .handler(async ({ data, context }) => {
    const core = await import("@/lib/affiliate-core.server");
    await core.ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: p } = await supabaseAdmin.from("payout_requests").select("*").eq("id", data.payoutId).maybeSingle();
    if (!p) throw new Error("Saque não encontrado");
    if (p.status === "PAID") throw new Error("Saque já pago.");

    const now = new Date().toISOString();
    await supabaseAdmin.from("payout_requests").update({
      status: data.status,
      processed_at: data.status === "PROCESSING" ? now : p.processed_at,
      paid_at: data.status === "PAID" ? now : null,
    }).eq("id", p.id);

    if (data.status === "PAID") {
      // converte a reserva em pagamento efetivo
      await core.ledgerWrite({
        affiliateId: p.affiliate_id, type: "PAYOUT_RELEASED", amountCents: p.amount_cents,
        referenceId: p.id, description: "Liberação da reserva de saque", period: p.period,
      });
      await core.ledgerWrite({
        affiliateId: p.affiliate_id, type: "PAYOUT_PAID", amountCents: -p.amount_cents,
        referenceId: p.id, description: "Saque pago", period: p.period,
      });
    } else if (data.status === "REJECTED") {
      await core.ledgerWrite({
        affiliateId: p.affiliate_id, type: "PAYOUT_RELEASED", amountCents: p.amount_cents,
        referenceId: p.id, description: "Saque rejeitado — saldo devolvido", period: p.period,
      });
    }

    await core.auditLog({
      affiliateId: p.affiliate_id, actorId: context.userId,
      action: data.status === "PAID" ? "PAYOUT_PAID" : `PAYOUT_${data.status}`,
      entityType: "payout", entityId: p.id, metadata: { amount_cents: p.amount_cents },
    });
    return { ok: true };
  });

export const ownerSetAffiliateStatus = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { affiliateId: string; active?: boolean; suspended?: boolean; under_review?: boolean }) => d)
  .handler(async ({ data, context }) => {
    const core = await import("@/lib/affiliate-core.server");
    await core.ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: Record<string, boolean> = {};
    if (data.active !== undefined) patch["active"] = data.active;
    if (data.suspended !== undefined) patch["suspended"] = data.suspended;
    if (data.under_review !== undefined) patch["under_review"] = data.under_review;
    await supabaseAdmin.from("affiliate_admins").update(patch as never).eq("id", data.affiliateId);
    await core.auditLog({
      affiliateId: data.affiliateId, actorId: context.userId, action: "AFFILIATE_STATUS_CHANGED",
      entityType: "affiliate", entityId: data.affiliateId, metadata: patch,
    });
    return { ok: true };
  });
