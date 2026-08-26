import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

/** Perfil do administrador afiliado autenticado (auto-provisiona a role). */
export const affiliateMe = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const core = await import("@/lib/affiliate-core.server");
    try {
      const me = await core.ensureAffiliateAdmin(context.userId);
      return { authorized: true as const, affiliate: me };
    } catch (err) {
      return { authorized: false as const, reason: (err as Error).message };
    }
  });

export const affiliateOverview = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const core = await import("@/lib/affiliate-core.server");
    const me = await core.ensureAffiliateAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: conv }, balance, { data: payouts }] = await Promise.all([
      supabaseAdmin
        .from("affiliate_conversions")
        .select("*")
        .eq("affiliate_id", me.id)
        .order("submitted_at", { ascending: false }),
      core.affiliateBalance(me.id),
      supabaseAdmin
        .from("payout_requests")
        .select("*")
        .eq("affiliate_id", me.id)
        .order("requested_at", { ascending: false }),
    ]);

    const rows = conv ?? [];
    const count = (s: string) => rows.filter((r) => r.status === s).length;
    const pendingCents = rows
      .filter((r) => ["SUBMITTED", "AI_REVIEW", "PENDING_OWNER_REVIEW", "FRAUD_REVIEW"].includes(r.status))
      .reduce((s, r) => s + (r.commission_amount_cents || 1495), 0);

    return {
      affiliate: me,
      balance,
      pendingCents,
      stats: {
        converted: rows.length,
        approved: count("APPROVED") + count("PAID_OUT"),
        pending: count("SUBMITTED") + count("AI_REVIEW") + count("PENDING_OWNER_REVIEW") + count("FRAUD_REVIEW"),
        rejected: count("REJECTED") + count("DUPLICATE"),
      },
      conversions: rows,
      payouts: payouts ?? [],
    };
  });

/**
 * Registra uma conversão. O frontend NÃO envia valores financeiros —
 * qualquer valor recebido é ignorado; comissão é calculada no servidor.
 */
export const affiliateSubmitConversion = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: {
    customerReference: string;
    planId?: string;
    conversionDate?: string;
    transactionId?: string;
    proofBase64: string;
    proofName: string;
  }) => {
    if (!d?.customerReference?.trim()) throw new Error("Cliente é obrigatório");
    if (!d?.proofBase64) throw new Error("Comprovação é obrigatória");
    return {
      customerReference: d.customerReference.trim().slice(0, 200),
      planId: "pro",
      conversionDate: d.conversionDate ?? new Date().toISOString().slice(0, 10),
      transactionId: d.transactionId?.trim().slice(0, 120) || null,
      proofBase64: d.proofBase64,
      proofName: d.proofName?.slice(0, 120) ?? "proof.png",
    };
  })
  .handler(async ({ data, context }) => {
    const core = await import("@/lib/affiliate-core.server");
    const me = await core.ensureAffiliateAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const engine = await import("@/lib/commission-antifraud-engine.server");

    const [meta, b64] = data.proofBase64.includes(",")
      ? [data.proofBase64.split(",")[0]!, data.proofBase64.split(",")[1]!]
      : ["data:image/png;base64", data.proofBase64];
    const mime = /data:([^;]+)/.exec(meta)?.[1] ?? "image/png";
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    if (bytes.length > 8 * 1024 * 1024) throw new Error("Arquivo muito grande (máx. 8MB)");
    const hash = await core.sha256Hex(bytes);

    const { saleCents, commissionCents } = core.officialCommissionCents(data.planId);

    // conversão criada em SUBMITTED — nunca aprovada pelo frontend
    const { data: conv, error: convErr } = await supabaseAdmin
      .from("affiliate_conversions")
      .insert({
        affiliate_id: me.id,
        customer_reference: data.customerReference,
        plan_id: data.planId,
        sale_amount_cents: saleCents,
        commission_amount_cents: commissionCents,
        transaction_id: data.transactionId,
        conversion_date: data.conversionDate,
        period: core.currentPeriod(new Date(data.conversionDate)),
        status: "SUBMITTED",
      })
      .select("*")
      .single();
    if (convErr) throw new Error(convErr.message);

    await core.auditLog({
      affiliateId: me.id, actorId: context.userId, action: "SALE_SUBMITTED",
      entityType: "conversion", entityId: conv.id,
      metadata: { customer: data.customerReference, transaction_id: data.transactionId },
    });

    const path = `${me.id}/${conv.id}-${Date.now()}.${(mime.split("/")[1] ?? "png").replace(/[^a-z0-9]/g, "")}`;
    const up = await supabaseAdmin.storage
      .from("conversion-proofs")
      .upload(path, bytes, { contentType: mime, upsert: false });
    if (up.error) throw new Error(up.error.message);

    await supabaseAdmin.from("affiliate_conversions").update({ status: "AI_REVIEW" }).eq("id", conv.id);

    const analysis = await engine.analyzeProofImage(`data:${mime};base64,${b64}`);
    const verdict = await engine.evaluateConversion({
      analysis,
      planId: data.planId,
      fileHash: hash,
      affiliateId: me.id,
      declaredTransactionId: data.transactionId,
    });

    const { error: proofErr } = await supabaseAdmin.from("conversion_proofs").insert({
      conversion_id: conv.id,
      affiliate_id: me.id,
      storage_path: path,
      file_hash_sha256: hash,
      ocr_data: analysis as never,
      ai_analysis: { ...analysis, verdict } as never,
      confidence_score: verdict.score,
      duplicate_check: verdict.duplicateCheck as never,
      transaction_match: verdict.transactionMatch,
    });
    if (proofErr && !/duplicate key/i.test(proofErr.message)) throw new Error(proofErr.message);

    await supabaseAdmin
      .from("affiliate_conversions")
      .update({
        status: verdict.status,
        matched_transaction_id: verdict.matchedTransactionId,
        transaction_match: verdict.transactionMatch,
        rejection_reason: verdict.reason,
        rejected_at: verdict.status === "REJECTED" || verdict.status === "DUPLICATE" ? new Date().toISOString() : null,
      })
      .eq("id", conv.id);

    await core.auditLog({
      affiliateId: me.id, actorId: context.userId, action: "AI_VALIDATION_COMPLETED",
      entityType: "conversion", entityId: conv.id,
      metadata: { status: verdict.status, score: verdict.score, transaction_match: verdict.transactionMatch, hash },
    });

    return { id: conv.id, status: verdict.status, reason: verdict.reason, score: verdict.score };
  });

export const affiliateProofUrl = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { conversionId: string }) => d)
  .handler(async ({ data, context }) => {
    const core = await import("@/lib/affiliate-core.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let affiliateId: string | null = null;
    try {
      affiliateId = (await core.ensureAffiliateAdmin(context.userId)).id;
    } catch {
      await core.ensureOwner(context.userId);
    }
    const q = supabaseAdmin.from("conversion_proofs").select("storage_path,affiliate_id").eq("conversion_id", data.conversionId);
    const { data: proof } = await (affiliateId ? q.eq("affiliate_id", affiliateId) : q).maybeSingle();
    if (!proof) return { url: null };
    const { data: signed } = await supabaseAdmin.storage
      .from("conversion-proofs")
      .createSignedUrl(proof.storage_path, 300);
    return { url: signed?.signedUrl ?? null };
  });

export const affiliateRequestPayout = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const core = await import("@/lib/affiliate-core.server");
    const me = await core.ensureAffiliateAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const balance = await core.affiliateBalance(me.id);
    const amount = balance.available_cents;
    if (amount <= 0) throw new Error("Sem saldo disponível para saque.");

    const period = core.currentPeriod();
    const { data: payout, error } = await supabaseAdmin
      .from("payout_requests")
      .insert({ affiliate_id: me.id, amount_cents: amount, period, status: "REQUESTED" })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    // congela o valor no ledger (impede saque duplicado)
    await core.ledgerWrite({
      affiliateId: me.id,
      type: "PAYOUT_RESERVED",
      amountCents: -amount,
      referenceId: payout.id,
      description: `Saque solicitado (${period})`,
      period,
    });
    await core.auditLog({
      affiliateId: me.id, actorId: context.userId, action: "PAYOUT_REQUESTED",
      entityType: "payout", entityId: payout.id, metadata: { amount_cents: amount, period },
    });

    return { payout, whatsapp: core.payoutWhatsappLink(amount, me.display_name), amountCents: amount };
  });
