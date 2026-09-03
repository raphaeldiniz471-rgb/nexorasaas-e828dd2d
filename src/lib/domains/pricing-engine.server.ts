/**
 * NEXORA — DOMAIN PRICING ENGINE (server-only).
 *
 * Fonte única de preço de domínios. NUNCA calcule preço no frontend nem em
 * outro módulo: tudo passa por `calculateDomainPrice()`.
 *
 * Regras:
 *  - Cobrança ANUAL (1 domínio = 1 ano); múltiplos anos são suportados
 *    internamente quando o TLD permite.
 *  - Custo de provider é REAL ou desconhecido (`null`) — jamais inventado.
 *  - Preço abaixo do custo é permitido apenas como subsídio explícito e
 *    sempre registrado (`SUBSIDIZED` + alerta interno).
 *  - Renovação nunca é escondida.
 */

export type PlanKey = "free" | "pro" | "enterprise";
export type PriceKind = "registration" | "renewal";
export type Priority = "CRITICAL" | "HIGH" | "NORMAL" | "LOW";

export type TldRecord = {
  id: string;
  tld: string;
  category: string;
  countryCode: string | null;
  provider: string;
  priority: Priority;
  featured: boolean;
  available: boolean;
  supportsRegistration: boolean;
  supportsRenewal: boolean;
  supportsTransfer: boolean;
  requiresDocument: boolean;
  requiresLocalPresence: boolean;
  minYears: number;
  maxYears: number;
  note: string | null;
  price: {
    currency: string;
    providerRegistrationCost: number | null;
    providerRenewalCost: number | null;
    registration: number | null;
    renewal: number | null;
    proRegistration: number | null;
    proRenewal: number | null;
    enterpriseRegistration: number | null;
    enterpriseRenewal: number | null;
    minimumMargin: number;
    promotionalPrice: number | null;
    promotionActive: boolean;
    promotionStartsAt: string | null;
    promotionEndsAt: string | null;
    subsidized: boolean;
    maxSubsidy: number;
  } | null;
};

export type PriceBreakdown = {
  domain: string | null;
  tld: string;
  plan: PlanKey;
  kind: PriceKind;
  years: number;
  currency: string;
  providerCost: number | null;
  basePrice: number;
  discount: number;
  promotionId: string | null;
  promotionName: string | null;
  subsidy: number;
  finalPrice: number;
  /** Preço total do período (anos × preço anual). */
  totalPrice: number;
  renewalPrice: number;
  margin: number | null;
  premium: boolean;
  status: "OK" | "SUBSIDIZED" | "UNPRICED" | "UNAVAILABLE";
  perYearLabel: string;
};

const PRIORITY_RANK: Record<Priority, number> = { CRITICAL: 0, HIGH: 1, NORMAL: 2, LOW: 3 };
const CACHE_MS = 5 * 60_000;

let cache: { at: number; currency: string; list: TldRecord[] } | null = null;

export const brl = (cents: number, currency = "BRL") =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency });

/** Catálogo + preços (com custo de provider) — apenas server. */
export async function loadPricingCatalog(currency = "BRL", force = false): Promise<TldRecord[]> {
  if (!force && cache && cache.currency === currency && Date.now() - cache.at < CACHE_MS) return cache.list;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("domain_tlds")
    .select("*, domain_prices(*)")
    .eq("available", true);

  const list: TldRecord[] = ((data ?? []) as any[]).map((t) => {
    const p = (t.domain_prices ?? []).find((x: any) => x.currency === currency && x.active) ?? null;
    return {
      id: t.id,
      tld: t.tld,
      category: t.category,
      countryCode: t.country_code ?? null,
      provider: t.provider,
      priority: (t.priority ?? "NORMAL") as Priority,
      featured: !!t.featured_tld,
      available: !!t.available,
      supportsRegistration: !!t.supports_registration,
      supportsRenewal: !!t.supports_renewal,
      supportsTransfer: !!t.supports_transfer,
      requiresDocument: !!t.requires_document,
      requiresLocalPresence: !!t.requires_local_presence,
      minYears: t.minimum_registration_years ?? 1,
      maxYears: t.maximum_registration_years ?? 10,
      note: t.note ?? null,
      price: p
        ? {
            currency: p.currency,
            providerRegistrationCost: p.provider_registration_cost,
            providerRenewalCost: p.provider_renewal_cost,
            registration: p.nexora_registration_price,
            renewal: p.nexora_renewal_price,
            proRegistration: p.pro_registration_price,
            proRenewal: p.pro_renewal_price,
            enterpriseRegistration: p.enterprise_registration_price,
            enterpriseRenewal: p.enterprise_renewal_price,
            minimumMargin: p.minimum_margin ?? 0,
            promotionalPrice: p.promotional_price,
            promotionActive: !!p.promotion_active,
            promotionStartsAt: p.promotion_starts_at,
            promotionEndsAt: p.promotion_ends_at,
            subsidized: !!p.subsidized,
            maxSubsidy: p.max_subsidy ?? 0,
          }
        : null,
    };
  });
  cache = { at: Date.now(), currency, list };
  return list;
}

export function invalidatePricingCache() {
  cache = null;
}

export const findTldRecord = (list: TldRecord[], tld: string) =>
  list.find((t) => t.tld === tld.replace(/^\./, "").toLowerCase());

type Promotion = {
  id: string;
  name: string;
  tld_id: string | null;
  plan: string | null;
  currency: string;
  discount_type: string;
  discount_value: number;
  fixed_price: number | null;
  first_year_only: boolean;
  renewal_price: number | null;
  starts_at: string | null;
  ends_at: string | null;
  active: boolean;
};

/** Promoções vigentes (cache curto embutido no catálogo). */
export async function loadActivePromotions(currency = "BRL"): Promise<Promotion[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = new Date().toISOString();
  const { data } = await supabaseAdmin
    .from("domain_promotions")
    .select("*")
    .eq("active", true)
    .eq("currency", currency);
  return ((data ?? []) as Promotion[]).filter(
    (p) => (!p.starts_at || p.starts_at <= now) && (!p.ends_at || p.ends_at >= now),
  );
}

function planPrice(rec: TldRecord, plan: PlanKey, kind: PriceKind): number | null {
  const p = rec.price;
  if (!p) return null;
  if (kind === "renewal") {
    if (plan === "enterprise") return p.enterpriseRenewal ?? p.proRenewal ?? p.renewal;
    if (plan === "pro") return p.proRenewal ?? p.renewal;
    return p.renewal;
  }
  if (plan === "enterprise") return p.enterpriseRegistration ?? p.proRegistration ?? p.registration;
  if (plan === "pro") return p.proRegistration ?? p.registration;
  return p.registration;
}

export type PriceInput = {
  domain?: string | null;
  tld: string;
  plan?: PlanKey;
  kind?: PriceKind;
  years?: number;
  available?: boolean | null;
  premium?: boolean;
  premiumPrice?: number | null;
  premiumRenewalPrice?: number | null;
  currency?: string;
  catalog: TldRecord[];
  promotions?: Promotion[];
};

/** MOTOR CENTRAL DE PREÇOS — toda a Nexora usa esta função. */
export function calculateDomainPrice(input: PriceInput): PriceBreakdown {
  const currency = input.currency ?? "BRL";
  const plan = input.plan ?? "free";
  const kind = input.kind ?? "registration";
  const rec = findTldRecord(input.catalog, input.tld);
  const years = Math.max(rec?.minYears ?? 1, input.years ?? 1);

  const empty = (status: PriceBreakdown["status"]): PriceBreakdown => ({
    domain: input.domain ?? null,
    tld: input.tld,
    plan,
    kind,
    years,
    currency,
    providerCost: null,
    basePrice: 0,
    discount: 0,
    promotionId: null,
    promotionName: null,
    subsidy: 0,
    finalPrice: 0,
    totalPrice: 0,
    renewalPrice: 0,
    margin: null,
    premium: !!input.premium,
    status,
    perYearLabel: "",
  });

  if (!rec) return empty("UNPRICED");
  if (input.available === false) return { ...empty("UNAVAILABLE"), tld: rec.tld };

  // Premium: nunca herda o preço normal.
  if (input.premium) {
    const reg = input.premiumPrice ?? null;
    const ren = input.premiumRenewalPrice ?? input.premiumPrice ?? null;
    if (reg === null) return { ...empty("UNPRICED"), premium: true, tld: rec.tld };
    return {
      ...empty("OK"),
      tld: rec.tld,
      premium: true,
      basePrice: reg,
      finalPrice: reg,
      totalPrice: reg * years,
      renewalPrice: ren ?? reg,
      perYearLabel: `${brl(reg, currency)} / ano`,
    };
  }

  const base = planPrice(rec, plan, kind);
  const renewalBase = planPrice(rec, plan, "renewal");
  if (base === null || renewalBase === null) return { ...empty("UNPRICED"), tld: rec.tld };

  let finalPrice = base;
  let discount = 0;
  let promotionId: string | null = null;
  let promotionName: string | null = null;
  let renewalPrice = renewalBase;

  // 1) Promoção configurada na própria linha de preço.
  const rowPromo = rec.price?.promotionActive ? rec.price.promotionalPrice : null;
  const nowIso = new Date().toISOString();
  const rowPromoValid =
    rowPromo !== null &&
    (!rec.price?.promotionStartsAt || rec.price.promotionStartsAt <= nowIso) &&
    (!rec.price?.promotionEndsAt || rec.price.promotionEndsAt >= nowIso);
  if (kind === "registration" && rowPromoValid && rowPromo! < finalPrice) {
    discount = finalPrice - rowPromo!;
    finalPrice = rowPromo!;
  }

  // 2) Campanhas (domain_promotions) — a melhor oferta vence.
  for (const promo of input.promotions ?? []) {
    if (promo.tld_id && promo.tld_id !== rec.id) continue;
    if (promo.plan && promo.plan !== plan) continue;
    if (kind === "renewal" && promo.first_year_only) continue;
    let candidate = base;
    if (promo.discount_type === "fixed_price" && promo.fixed_price !== null) candidate = promo.fixed_price;
    else if (promo.discount_type === "amount") candidate = base - promo.discount_value;
    else candidate = Math.round(base * (1 - promo.discount_value / 100));
    candidate = Math.max(0, candidate);
    if (candidate < finalPrice) {
      finalPrice = candidate;
      discount = base - candidate;
      promotionId = promo.id;
      promotionName = promo.name;
      if (promo.renewal_price !== null && promo.renewal_price !== undefined) renewalPrice = promo.renewal_price;
    }
  }

  const providerCost = kind === "renewal" ? rec.price?.providerRenewalCost ?? null : rec.price?.providerRegistrationCost ?? null;
  const subsidy = providerCost !== null && finalPrice < providerCost ? providerCost - finalPrice : 0;
  const margin = providerCost !== null ? finalPrice - providerCost : null;

  return {
    domain: input.domain ?? null,
    tld: rec.tld,
    plan,
    kind,
    years,
    currency,
    providerCost,
    basePrice: base,
    discount,
    promotionId,
    promotionName,
    subsidy,
    finalPrice,
    totalPrice: finalPrice + renewalPrice * (years - 1),
    renewalPrice,
    margin,
    premium: false,
    status: subsidy > 0 ? "SUBSIDIZED" : "OK",
    perYearLabel: `${brl(finalPrice, currency)} / ano`,
  };
}

/** Alerta interno (preço abaixo do custo, margem baixa, promoção expirada…). */
export async function raisePricingAlert(args: {
  tld: string | null;
  kind: string;
  severity?: "info" | "warn" | "critical";
  message: string;
  detail?: Record<string, unknown>;
}): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("domain_pricing_alerts").insert({
      tld: args.tld,
      kind: args.kind,
      severity: args.severity ?? "warn",
      message: args.message,
      detail: args.detail ?? {},
    } as never);
  } catch {
    /* alerta nunca quebra o fluxo comercial */
  }
}

/** Verificação de sanidade financeira antes de cobrar. */
export async function assertPriceIsSafe(p: PriceBreakdown): Promise<void> {
  if (p.status === "UNPRICED") throw new Error("Preço indisponível para esta extensão no momento.");
  if (p.status === "UNAVAILABLE") throw new Error("Esse domínio está indisponível.");
  if (p.subsidy > 0) {
    await raisePricingAlert({
      tld: p.tld,
      kind: "price_below_cost",
      severity: "warn",
      message: `Preço abaixo do custo em .${p.tld} (subsídio de ${brl(p.subsidy, p.currency)}).`,
      detail: { providerCost: p.providerCost, finalPrice: p.finalPrice, promotion: p.promotionName },
    });
  }
}

/** Ordenação comercial da busca: prioridade → disponibilidade → preço. */
export function sortByCommercialPriority<T extends { tld: string; available?: boolean | null; price?: number | null }>(
  items: T[],
  catalog: TldRecord[],
): T[] {
  return [...items].sort((a, b) => {
    const ra = findTldRecord(catalog, a.tld);
    const rb = findTldRecord(catalog, b.tld);
    const pa = PRIORITY_RANK[ra?.priority ?? "NORMAL"];
    const pb = PRIORITY_RANK[rb?.priority ?? "NORMAL"];
    if (pa !== pb) return pa - pb;
    const av = a.available === false ? 1 : 0;
    const bv = b.available === false ? 1 : 0;
    if (av !== bv) return av - bv;
    return (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER);
  });
}

/** Ordem de exibição padrão da busca (com .com e .com.br primeiro). */
export function defaultSearchTlds(catalog: TldRecord[], limit = 12): string[] {
  const ordered = [...catalog].sort((a, b) => {
    const pa = PRIORITY_RANK[a.priority];
    const pb = PRIORITY_RANK[b.priority];
    if (pa !== pb) return pa - pb;
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return (a.price?.registration ?? 1e9) - (b.price?.registration ?? 1e9);
  });
  const head = ["com", "com.br", "net", "org"];
  const rest = ordered.map((t) => t.tld).filter((t) => !head.includes(t));
  return [...head.filter((t) => catalog.some((c) => c.tld === t)), ...rest].slice(0, limit);
}
