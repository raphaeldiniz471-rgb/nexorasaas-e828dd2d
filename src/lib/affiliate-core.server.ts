/**
 * NEXORA — AFFILIATE / ADMIN COMMISSION CORE (server-only)
 *
 * Regra absoluta: o administrador NUNCA define quanto ganhou.
 * Todo valor financeiro é calculado aqui, no servidor, a partir do plano oficial.
 */

export const AFFILIATE_ADMIN_EMAILS = [
  "nexorafiliada@gmail.com",
  "joaopedroloiola24@gmail.com",
  "gabrielafiliado71@gmail.com",
  "buenolaura587@gmail.com",
  "ascolybernardo@gmail.com",
] as const;

export const OWNER_WHATSAPP = "2199772538";

/** Planos oficiais — valores SEMPRE em centavos. */
export const OFFICIAL_PLANS: Record<string, { label: string; priceCents: number; rate: number }> = {
  pro: { label: "Pro", priceCents: 2990, rate: 0.5 },
};

export function officialCommissionCents(planId: string): { saleCents: number; commissionCents: number } {
  const plan = OFFICIAL_PLANS[planId] ?? OFFICIAL_PLANS["pro"]!;
  return {
    saleCents: plan.priceCents,
    commissionCents: Math.round(plan.priceCents * plan.rate),
  };
}

export function brl(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function currentPeriod(d: Date = new Date()): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", bytes as unknown as ArrayBuffer);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

type Admin = Awaited<ReturnType<typeof getAdmin>>;
async function getAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export type AffiliateRow = {
  id: string;
  user_id: string;
  email: string;
  display_name: string | null;
  commission_rate: number;
  active: boolean;
  suspended: boolean;
  under_review: boolean;
};

/**
 * Valida a sessão e garante que o usuário é um administrador afiliado autorizado.
 * A autorização depende do e-mail REAL da sessão (nunca do frontend).
 */
export async function ensureAffiliateAdmin(userId: string): Promise<AffiliateRow> {
  const db: Admin = await getAdmin();
  const { data: authUser } = await db.auth.admin.getUserById(userId);
  const email = (authUser?.user?.email ?? "").toLowerCase().trim();
  if (!email || !(AFFILIATE_ADMIN_EMAILS as readonly string[]).includes(email)) {
    throw new Error("AFFILIATE_FORBIDDEN");
  }

  const { data: existing } = await db
    .from("affiliate_admins")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  let row = existing as AffiliateRow | null;
  if (!row) {
    const { data: created, error } = await db
      .from("affiliate_admins")
      .insert({
        user_id: userId,
        email,
        display_name: (authUser?.user?.user_metadata?.["full_name"] as string) ?? email.split("@")[0]!,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    row = created as unknown as AffiliateRow;
  }

  // role persistida
  await db.from("user_roles").upsert(
    { user_id: userId, role: "admin_affiliate" as never },
    { onConflict: "user_id,role" },
  );

  if (row.suspended || !row.active) throw new Error("AFFILIATE_SUSPENDED");
  return row;
}

/** Owner / admin da plataforma. */
export async function ensureOwner(userId: string): Promise<void> {
  const db = await getAdmin();
  const { data } = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .in("role", ["owner", "admin"] as never);
  if (!data?.length) {
    const { assertOwnerAccess } = await import("@/lib/owner-guard.server");
    await assertOwnerAccess(userId);
  }
}

export async function auditLog(entry: {
  affiliateId?: string | null;
  actorId?: string | null;
  action: string;
  entityType?: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const db = await getAdmin();
  await db.from("affiliate_audit_logs").insert({
    affiliate_id: entry.affiliateId ?? null,
    actor_id: entry.actorId ?? null,
    action: entry.action,
    entity_type: entry.entityType ?? null,
    entity_id: entry.entityId ?? null,
    metadata: (entry.metadata ?? {}) as never,
  });
}

export type Balance = {
  approved_cents: number;
  paid_cents: number;
  reserved_cents: number;
  available_cents: number;
};

export async function affiliateBalance(affiliateId: string): Promise<Balance> {
  const db = await getAdmin();
  const { data } = await db
    .from("commission_ledger")
    .select("type,amount_cents")
    .eq("affiliate_id", affiliateId);
  const rows = (data ?? []) as Array<{ type: string; amount_cents: number }>;
  const sumOf = (t: string) => rows.filter((r) => r.type === t).reduce((s, r) => s + r.amount_cents, 0);
  return {
    approved_cents: sumOf("SALE_APPROVED"),
    paid_cents: -sumOf("PAYOUT_PAID"),
    reserved_cents: -sumOf("PAYOUT_RESERVED"),
    available_cents: rows.reduce((s, r) => s + r.amount_cents, 0),
  };
}

/** Único caminho autorizado para movimentar saldo. */
export async function ledgerWrite(entry: {
  affiliateId: string;
  conversionId?: string | null;
  type: "SALE_APPROVED" | "PAYOUT_RESERVED" | "PAYOUT_PAID" | "ADJUSTMENT" | "PAYOUT_RELEASED";
  amountCents: number;
  referenceId?: string | null;
  description?: string;
  period?: string;
}): Promise<void> {
  const db = await getAdmin();
  const { error } = await db.from("commission_ledger").insert({
    affiliate_id: entry.affiliateId,
    conversion_id: entry.conversionId ?? null,
    type: entry.type,
    amount_cents: Math.trunc(entry.amountCents),
    reference_id: entry.referenceId ?? null,
    description: entry.description ?? null,
    period: entry.period ?? currentPeriod(),
  });
  if (error) throw new Error(error.message);
}

export function payoutWhatsappLink(amountCents: number): string {
  const msg =
    `Olá! Sou administrador da Nexora e gostaria de solicitar o pagamento da minha comissão referente às vendas aprovadas neste período.\n\n` +
    `Valor disponível para saque: ${brl(amountCents)}.\n\n` +
    `As vendas e respectivas comprovações estão registradas no meu painel de administrador.`;
  return `https://wa.me/55${OWNER_WHATSAPP}?text=${encodeURIComponent(msg)}`;
}
