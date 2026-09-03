/**
 * NEXORA — ADMINISTRAÇÃO DO DOMAIN PRICING ENGINE.
 *
 * Apenas owner/admin. Usuários comuns nunca alteram custo, margem, subsídio
 * ou regras de preço. Toda alteração é auditada em `domain_price_audit`.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdminAuth } from "@/lib/security/authz.middleware";

const PRICE_FIELDS = [
  "provider_registration_cost",
  "provider_renewal_cost",
  "nexora_registration_price",
  "nexora_renewal_price",
  "pro_registration_price",
  "pro_renewal_price",
  "enterprise_registration_price",
  "enterprise_renewal_price",
  "minimum_margin",
  "promotional_price",
  "max_subsidy",
] as const;

/** Catálogo completo com custo, margem e alertas (visão administrativa). */
export const adminPricingOverview = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [tlds, promos, alerts, orders] = await Promise.all([
      supabaseAdmin.from("domain_tlds").select("*, domain_prices(*)").order("priority").limit(500),
      supabaseAdmin.from("domain_promotions").select("*").order("created_at", { ascending: false }).limit(100),
      supabaseAdmin.from("domain_pricing_alerts").select("*").eq("resolved", false).order("created_at", { ascending: false }).limit(50),
      supabaseAdmin.from("domain_orders").select("tld, kind, plan, currency, amount_cents, provider_cost_cents, discount_cents, subsidy_cents, status, created_at").limit(2000),
    ]);

    // Métricas financeiras (revenue, custo, desconto, subsídio, margem).
    const rows = (orders.data ?? []) as any[];
    const agg = new Map<string, { tld: string; orders: number; revenue: number; cost: number; discount: number; subsidy: number }>();
    for (const o of rows) {
      const k = o.tld ?? "—";
      const cur = agg.get(k) ?? { tld: k, orders: 0, revenue: 0, cost: 0, discount: 0, subsidy: 0 };
      cur.orders += 1;
      cur.revenue += o.amount_cents ?? 0;
      cur.cost += o.provider_cost_cents ?? 0;
      cur.discount += o.discount_cents ?? 0;
      cur.subsidy += o.subsidy_cents ?? 0;
      agg.set(k, cur);
    }
    const metrics = [...agg.values()].map((m) => ({
      ...m,
      grossProfit: m.revenue - m.cost,
      grossMargin: m.revenue > 0 ? Math.round(((m.revenue - m.cost) / m.revenue) * 100) : null,
    }));

    return { tlds: tlds.data ?? [], promotions: promos.data ?? [], alerts: alerts.data ?? [], metrics };
  });

/** Altera preço/custo/margem/subsídio de um TLD com auditoria obrigatória. */
export const adminUpdateTldPricing = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        tld: z.string().trim().min(2).max(40),
        currency: z.string().trim().length(3).default("BRL"),
        reason: z.string().trim().max(240).optional(),
        allowSubsidy: z.boolean().default(false),
        values: z.record(z.enum(PRICE_FIELDS), z.number().int().min(0).max(10_000_00)),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const engine = await import("./domains/pricing-engine.server");
    const { logSecurityAudit } = await import("./security/audit-log.server");
    const userId = (context as any).userId as string;

    const { data: tldRow } = await supabaseAdmin
      .from("domain_tlds")
      .select("id, tld")
      .eq("normalized_tld", data.tld.replace(/^\./, "").toLowerCase())
      .maybeSingle();
    if (!tldRow) throw new Error("Extensão não encontrada.");

    const { data: priceRow } = await supabaseAdmin
      .from("domain_prices")
      .select("*")
      .eq("tld_id", (tldRow as any).id)
      .eq("currency", data.currency)
      .maybeSingle();
    const prev = (priceRow as any) ?? {};

    const next: Record<string, unknown> = { ...data.values, updated_at: new Date().toISOString() };
    const cost = (next["provider_registration_cost"] ?? prev.provider_registration_cost) as number | null;
    const price = (next["nexora_registration_price"] ?? prev.nexora_registration_price) as number | null;
    // Proteção contra prejuízo acidental: só passa com subsídio explícito.
    if (cost !== null && cost !== undefined && price !== null && price !== undefined && price < cost) {
      if (!data.allowSubsidy) {
        throw new Error("Preço abaixo do custo do provider. Marque o subsídio explicitamente para prosseguir.");
      }
      next["subsidized"] = true;
      next["max_subsidy"] = Math.max((next["max_subsidy"] as number) ?? 0, cost - price);
      await engine.raisePricingAlert({
        tld: (tldRow as any).tld,
        kind: "subsidy_configured",
        severity: "warn",
        message: `Subsídio explícito configurado em .${(tldRow as any).tld}.`,
        detail: { cost, price, by: userId },
      });
    }

    if (priceRow) {
      await supabaseAdmin.from("domain_prices").update(next as never).eq("id", prev.id);
    } else {
      await supabaseAdmin.from("domain_prices").insert({ tld_id: (tldRow as any).id, currency: data.currency, ...next } as never);
    }

    const audit = Object.entries(data.values).map(([field, value]) => ({
      tld_id: (tldRow as any).id,
      tld: (tldRow as any).tld,
      field,
      previous_value: prev[field] ?? null,
      new_value: value,
      currency: data.currency,
      changed_by: userId,
      reason: data.reason ?? null,
    }));
    if (audit.length) await supabaseAdmin.from("domain_price_audit").insert(audit as never);

    engine.invalidatePricingCache();
    await logSecurityAudit({ actorId: userId, event: "domain.pricing.update", resource: "domain_prices", resourceId: (tldRow as any).id, details: { tld: (tldRow as any).tld, fields: Object.keys(data.values) } });
    return { ok: true };
  });

/** Ativa/desativa TLD, prioridade e destaque comercial. */
export const adminUpdateTldSettings = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        tld: z.string().trim().min(2).max(40),
        available: z.boolean().optional(),
        featured: z.boolean().optional(),
        priority: z.enum(["CRITICAL", "HIGH", "NORMAL", "LOW"]).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const engine = await import("./domains/pricing-engine.server");
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (data.available !== undefined) patch["available"] = data.available;
    if (data.featured !== undefined) patch["featured_tld"] = data.featured;
    if (data.priority !== undefined) patch["priority"] = data.priority;
    await supabaseAdmin.from("domain_tlds").update(patch as never).eq("normalized_tld", data.tld.replace(/^\./, "").toLowerCase());
    engine.invalidatePricingCache();
    return { ok: true };
  });

/** Cria/atualiza campanha promocional. */
export const adminUpsertPromotion = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().trim().min(2).max(80),
        tld: z.string().trim().max(40).nullable().optional(),
        plan: z.enum(["free", "pro", "enterprise"]).nullable().optional(),
        currency: z.string().trim().length(3).default("BRL"),
        discountType: z.enum(["percent", "amount", "fixed_price"]),
        discountValue: z.number().int().min(0).max(100_000).default(0),
        fixedPrice: z.number().int().min(0).max(1_000_000).nullable().optional(),
        firstYearOnly: z.boolean().default(true),
        renewalPrice: z.number().int().min(0).max(1_000_000).nullable().optional(),
        maxDomainsPerUser: z.number().int().min(1).max(100).nullable().optional(),
        startsAt: z.string().nullable().optional(),
        endsAt: z.string().nullable().optional(),
        active: z.boolean().default(true),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let tldId: string | null = null;
    if (data.tld) {
      const { data: row } = await supabaseAdmin.from("domain_tlds").select("id").eq("normalized_tld", data.tld.replace(/^\./, "").toLowerCase()).maybeSingle();
      tldId = (row as any)?.id ?? null;
    }
    const payload = {
      name: data.name,
      tld_id: tldId,
      plan: data.plan ?? null,
      currency: data.currency,
      discount_type: data.discountType,
      discount_value: data.discountValue,
      fixed_price: data.fixedPrice ?? null,
      first_year_only: data.firstYearOnly,
      renewal_price: data.renewalPrice ?? null,
      max_domains_per_user: data.maxDomainsPerUser ?? null,
      starts_at: data.startsAt ?? null,
      ends_at: data.endsAt ?? null,
      active: data.active,
      updated_at: new Date().toISOString(),
    };
    if (data.id) await supabaseAdmin.from("domain_promotions").update(payload as never).eq("id", data.id);
    else await supabaseAdmin.from("domain_promotions").insert(payload as never);
    return { ok: true };
  });

/** Sincroniza custos/capacidades com o provider (quando houver pricing API). */
export const adminSyncProviderPricing = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    const { syncProviderPricing } = await import("./domains/provider-sync.server");
    return syncProviderPricing((context as any).userId);
  });
