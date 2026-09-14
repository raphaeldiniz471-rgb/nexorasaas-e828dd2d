/**
 * NEXORA — DOMAIN SERVICE (aba "Meus Domínios").
 *
 * Camada única de domínios: consolida `custom_domains`, `domain_orders`,
 * `domain_dns_records` e `project_domain_events`, reutilizando o Domain Brain
 * existente (diagnóstico DNS/SSL real) e o Provider Adapter.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

const uuid = z.string().uuid();
const DNS_TYPES = ["A", "AAAA", "CNAME", "MX", "TXT", "NS", "CAA", "SRV"] as const;

/** Escritas financeiras nunca usam a sessão do navegador. */
async function domainOrdersWriter() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function logEvent(
  db: any,
  userId: string,
  d: { id?: string | null; domain: string; projectId?: string | null },
  event: string,
  status: string,
  detail: Record<string, unknown> = {},
) {
  await db.from("project_domain_events").insert({
    user_id: userId,
    domain_id: d.id ?? null,
    project_id: d.projectId ?? null,
    domain: d.domain,
    event,
    status,
    detail,
  });
}

const OWNER_EMAIL = "raphaeldiniz471@gmail.com";
const OWNER_DOMAIN_ALLOWANCE = 1000;

/** Conta do dono (validada no backend com e-mail confirmado). */
async function isOwnerAccount(supabase: any): Promise<boolean> {
  const { data } = await supabase.auth.getUser();
  const u = data?.user as { email?: string | null; email_confirmed_at?: string | null } | undefined;
  return !!u?.email && u.email.toLowerCase() === OWNER_EMAIL && !!u.email_confirmed_at;
}

async function domainAllowance(supabase: any, userId: string) {
  if (await isOwnerAccount(supabase)) return OWNER_DOMAIN_ALLOWANCE;
  const { data } = await supabase.from("profiles").select("plan,trial_status").eq("id", userId).maybeSingle();
  const plan = (data as { plan?: string; trial_status?: string } | null) ?? null;
  if (plan?.plan === "pro_plus") return 3;
  if (plan?.plan === "pro" || plan?.trial_status === "active") return 1;
  throw new Error("Domínios personalizados fazem parte dos planos Pro e Pro+.");
}


async function assertDomainCapacity(supabase: any, userId: string) {
  const allowance = await domainAllowance(supabase, userId);
  const [{ count: connected }, { count: pending }] = await Promise.all([
    supabase.from("custom_domains").select("id", { count: "exact", head: true }).eq("user_id", userId),
    supabase.from("domain_orders").select("id", { count: "exact", head: true }).eq("user_id", userId).in("status", ["PENDING_PAYMENT", "PAYMENT_CONFIRMED", "REGISTERING"]),
  ]);
  if ((connected ?? 0) + (pending ?? 0) >= allowance) {
    throw new Error(
      allowance > 3
        ? "Limite de domínios da conta atingido."
        : allowance === 1
          ? "O Plano Pro inclui 1 domínio personalizado por conta."
          : "O Plano Pro+ permite até 3 domínios personalizados por conta.",
    );
  }

}

/** Visão consolidada da aba: resumo + domínios + sites + pedidos + atividade. */
export const getDomainsOverview = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as any;
    const [domainsRes, sitesRes, ordersRes, eventsRes, profileRes] = await Promise.all([
      supabase.from("custom_domains").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      supabase.from("ai_builder_projects").select("id,name").eq("user_id", userId).order("updated_at", { ascending: false }).limit(100),
      supabase.from("domain_orders").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
      supabase.from("project_domain_events").select("id,domain,event,status,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(30),
      supabase.from("profiles").select("plan,trial_status").eq("id", userId).maybeSingle(),
    ]);

    const domains = (domainsRes.data ?? []) as any[];
    const now = Date.now();
    const soon = domains.filter((d) => d.expires_at && new Date(d.expires_at).getTime() - now < 45 * 864e5).length;
    const summary = {
      active: domains.filter((d) => d.status === "active").length,
      expiring: soon,
      pending: domains.filter((d) => d.status !== "active" && d.status !== "failed").length,
      ssl: domains.filter((d) => d.ssl_status === "issued").length,
    };
    const prof = (profileRes.data ?? {}) as { plan?: string; trial_status?: string };
    const owner = await isOwnerAccount(supabase);
    const planSlug = owner ? "pro_plus" : prof.plan === "pro_plus" ? "pro_plus" : prof.plan === "pro" || prof.trial_status === "active" ? "pro" : "free";
    const allowance = owner ? OWNER_DOMAIN_ALLOWANCE : planSlug === "pro_plus" ? 3 : planSlug === "pro" ? 1 : 0;

    const pendingOrders = ((ordersRes.data ?? []) as any[]).filter((o) =>
      ["PENDING_PAYMENT", "PAYMENT_CONFIRMED", "REGISTERING"].includes(String(o.status)),
    ).length;
    return {
      summary,
      domains,
      sites: (sitesRes.data ?? []) as Array<{ id: string; name: string }>,
      orders: (ordersRes.data ?? []) as any[],
      events: (eventsRes.data ?? []) as any[],
      isPro: planSlug !== "free",
      plan: planSlug,
      domainAllowance: allowance,
      domainsUsed: domains.length + pendingOrders,
    };
  });

async function userPlan(supabase: any, userId: string): Promise<"free" | "pro" | "enterprise"> {
  const { data } = await supabase.from("profiles").select("plan,trial_status").eq("id", userId).maybeSingle();
  const p = (data ?? {}) as { plan?: string; trial_status?: string };
  if (p.plan === "enterprise") return "enterprise";
  return p.plan === "pro" || p.plan === "pro_plus" || p.trial_status === "active" ? "pro" : "free";
}

/**
 * Busca de disponibilidade REAL + preço ANUAL calculado pelo Pricing Engine.
 * Nenhum preço vem do frontend; ordenação usa prioridade comercial.
 */
export const searchDomainAvailability = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ query: z.string().trim().min(1).max(80), category: z.string().trim().max(40).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    const { parseDomainQuery } = await import("./domains/tld-catalog");
    const { checkMany } = await import("./domains/provider-adapter.server");
    const engine = await import("./domains/pricing-engine.server");
    const { consumeRateLimit, rateSubject } = await import("./security/rate-limit.server");
    const rl = await consumeRateLimit("api:public", rateSubject(userId), { max: 40, windowSeconds: 60 });
    if (!rl.allowed) throw new Error("Muitas buscas seguidas. Aguarde alguns segundos e tente novamente.");

    const { sld, tld } = parseDomainQuery(data.query);
    if (!sld || sld.length < 2) return { sld: "", plan: "free", results: [] as any[] };

    const catalog = await engine.loadPricingCatalog("BRL");
    const promotions = await engine.loadActivePromotions("BRL");
    const plan = await userPlan(supabase, userId);

    const pool = data.category ? catalog.filter((t) => t.category === data.category).map((t) => t.tld) : engine.defaultSearchTlds(catalog, 12);
    const tlds = tld ? [tld, ...pool.filter((t) => t !== tld)] : pool;
    const availability = await checkMany(sld, tlds.slice(0, 12));

    const results = availability.map((a) => {
      const price = engine.calculateDomainPrice({
        domain: a.domain,
        tld: a.tld,
        plan,
        kind: "registration",
        years: 1,
        available: a.available,
        catalog,
        promotions,
      });
      const rec = engine.findTldRecord(catalog, a.tld);
      return {
        domain: a.domain,
        tld: a.tld,
        available: a.available,
        category: rec?.category ?? null,
        priority: rec?.priority ?? "NORMAL",
        featured: rec?.featured ?? false,
        requiresDocument: rec?.requiresDocument ?? false,
        transferable: rec?.supportsTransfer ?? false,
        note: rec?.note ?? a.note ?? null,
        currency: price.currency,
        priceCents: price.status === "OK" || price.status === "SUBSIDIZED" ? price.finalPrice : null,
        basePriceCents: price.basePrice || null,
        discountCents: price.discount,
        renewalCents: price.renewalPrice || null,
        promotion: price.promotionName,
        perYearLabel: price.perYearLabel,
        status: price.status,
      };
    });

    return {
      sld,
      plan,
      results: engine.sortByCommercialPriority(
        results.map((r) => ({ ...r, price: r.priceCents })),
        catalog,
      ),
    };
  });

/** Catálogo comercial (categorias + extensões) para a UI — sem preço hardcoded. */
export const getDomainCatalog = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const engine = await import("./domains/pricing-engine.server");
    const plan = await userPlan((context as any).supabase, (context as any).userId);
    const catalog = await engine.loadPricingCatalog("BRL");
    const promotions = await engine.loadActivePromotions("BRL");
    const items = catalog.map((t) => {
      const p = engine.calculateDomainPrice({ tld: t.tld, plan, kind: "registration", catalog, promotions });
      return {
        tld: t.tld,
        category: t.category,
        priority: t.priority,
        featured: t.featured,
        requiresDocument: t.requiresDocument,
        transferable: t.supportsTransfer,
        minYears: t.minYears,
        maxYears: t.maxYears,
        currency: p.currency,
        priceCents: p.status === "UNPRICED" ? null : p.finalPrice,
        renewalCents: p.renewalPrice || null,
        perYearLabel: p.perYearLabel,
        promotion: p.promotionName,
      };
    });
    const categories = [...new Set(items.map((i) => i.category))];
    return { plan, categories, items };
  });

/** Cotação recalculada — obrigatória imediatamente antes do checkout/cobrança. */
export const quoteDomainPrice = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        domain: z.string().trim().toLowerCase().min(4).max(253),
        years: z.number().int().min(1).max(10).default(1),
        kind: z.enum(["registration", "renewal"]).default("registration"),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    const { parseDomainQuery } = await import("./domains/tld-catalog");
    const { checkAvailability } = await import("./domains/provider-adapter.server");
    const engine = await import("./domains/pricing-engine.server");
    const { sld, tld } = parseDomainQuery(data.domain);
    if (!sld || !tld) throw new Error("Informe um domínio válido.");
    const catalog = await engine.loadPricingCatalog("BRL", true);
    const promotions = await engine.loadActivePromotions("BRL");
    const plan = await userPlan(supabase, userId);
    const availability = data.kind === "registration" ? await checkAvailability(sld, tld) : null;
    const quote = engine.calculateDomainPrice({
      domain: `${sld}.${tld}`,
      tld,
      plan,
      kind: data.kind,
      years: data.years,
      available: availability?.available ?? true,
      catalog,
      promotions,
    });
    return quote;
  });


/**
 * Pedido de registro — idempotente e SEM cobrança implícita.
 * O domínio só é registrado e conectado ao site depois do pagamento confirmado
 * (ver `settleDomainOrder` em `domains/order-settlement.server`).
 */
export const createDomainOrder = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        domain: z.string().trim().toLowerCase().min(4).max(253),
        years: z.number().int().min(1).max(5).default(1),
        idempotencyKey: z.string().trim().min(8).max(80),
        projectId: uuid.nullable().optional(),
        registrant: z
          .object({
            type: z.enum(["pf", "pj"]),
            name: z.string().trim().min(2).max(120),
            document: z.string().trim().min(11).max(20),
            company: z.string().trim().max(120).optional(),
            email: z.string().trim().email().max(160),
            phone: z.string().trim().min(8).max(24),
            country: z.string().trim().max(60).default("BR"),
            state: z.string().trim().max(60).optional(),
            city: z.string().trim().max(80).optional(),
            address: z.string().trim().max(160).optional(),
            zip: z.string().trim().max(16).optional(),
          })
          .strict(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    await assertDomainCapacity(supabase, userId);
    const { parseDomainQuery } = await import("./domains/tld-catalog");
    const { checkAvailability } = await import("./domains/provider-adapter.server");
    const engine = await import("./domains/pricing-engine.server");

    const { sld, tld } = parseDomainQuery(data.domain);
    const catalog = await engine.loadPricingCatalog("BRL", true);
    const entry = tld ? engine.findTldRecord(catalog, tld) : undefined;
    if (!sld || !entry || !entry.supportsRegistration) throw new Error("Extensão não disponível para registro pela Nexora.");
    if (data.years < entry.minYears) throw new Error(`Esta extensão exige registro mínimo de ${entry.minYears} ano(s).`);

    // Site escolhido precisa pertencer ao usuário.
    let projectId: string | null = data.projectId ?? null;
    if (projectId) {
      const { data: proj } = await supabase.from("ai_builder_projects").select("id").eq("id", projectId).eq("user_id", userId).maybeSingle();
      if (!proj) throw new Error("Site não encontrado na sua conta.");
    }

    // Idempotência: mesma chave → mesmo pedido.
    const { data: existing } = await supabase
      .from("domain_orders")
      .select("*")
      .eq("user_id", userId)
      .eq("idempotency_key", data.idempotencyKey)
      .maybeSingle();
    if (existing) return { order: existing, reused: true, message: null as string | null };

    const availability = await checkAvailability(sld, entry.tld);
    // Só bloqueia com evidência autoritativa (RDAP). Heurística de DNS não impede a compra.
    if (availability.available === false && availability.source === "rdap") {
      throw new Error("Esse domínio acabou de ficar indisponível. Escolha outro.");
    }

    // Preço SEMPRE recalculado pelo Pricing Engine imediatamente antes da cobrança.
    const promotions = await engine.loadActivePromotions("BRL");
    const plan = await userPlan(supabase, userId);
    const price = engine.calculateDomainPrice({
      domain: availability.domain,
      tld: entry.tld,
      plan,
      kind: "registration",
      years: data.years,
      available: availability.available,
      catalog,
      promotions,
    });
    await engine.assertPriceIsSafe(price);

    const writer = await domainOrdersWriter();
    const { data: order, error } = await writer
      .from("domain_orders")
      .insert({
        user_id: userId,
        domain: availability.domain,
        tld: entry.tld,
        kind: "registration",
        years: data.years,
        amount_cents: price.totalPrice,
        currency: price.currency,
        plan,
        project_id: projectId,
        provider_cost_cents: price.providerCost,
        discount_cents: price.discount,
        subsidy_cents: price.subsidy,
        renewal_price_cents: price.renewalPrice,
        promotion_id: price.promotionId,
        pricing: price,
        status: "PENDING_PAYMENT",
        payment_status: "pending",
        provider: entry.provider,
        idempotency_key: data.idempotencyKey,
        registrant: data.registrant,
      })
      .select("*")
      .single();

    if (error) {
      if ((error as { code?: string }).code === "23505") {
        const { data: dup } = await supabase.from("domain_orders").select("*").eq("user_id", userId).eq("idempotency_key", data.idempotencyKey).maybeSingle();
        if (dup) return { order: dup, reused: true, message: null };
      }
      throw new Error("Não foi possível iniciar o pedido. Nenhuma cobrança foi realizada.");
    }

    await logEvent(supabase, userId, { domain: availability.domain, projectId }, "order_created", "PENDING_PAYMENT", {
      years: data.years,
      amount_cents: price.totalPrice,
    });

    return { order, reused: false, message: null as string | null };
  });


/**
 * Resgata o domínio gratuito incluído no plano Pro/Pro+.
 * O usuário ainda precisa informar os dados do titular, mas não paga nada:
 * a Nexora registra o domínio e conecta ao site escolhido.
 */
export const claimPlanDomain = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        domain: z.string().trim().toLowerCase().min(4).max(253),
        idempotencyKey: z.string().trim().min(8).max(80),
        projectId: uuid.nullable().optional(),
        registrant: z
          .object({
            type: z.enum(["pf", "pj"]),
            name: z.string().trim().min(2).max(120),
            document: z.string().trim().min(11).max(20),
            company: z.string().trim().max(120).optional(),
            email: z.string().trim().email().max(160),
            phone: z.string().trim().min(8).max(24),
            country: z.string().trim().max(60).default("BR"),
            state: z.string().trim().max(60).optional(),
            city: z.string().trim().max(80).optional(),
            address: z.string().trim().max(160).optional(),
            zip: z.string().trim().max(16).optional(),
          })
          .strict(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    await assertDomainCapacity(supabase, userId);

    const { parseDomainQuery } = await import("./domains/tld-catalog");
    const { checkAvailability } = await import("./domains/provider-adapter.server");
    const engine = await import("./domains/pricing-engine.server");
    const { settleDomainOrder } = await import("./domains/order-settlement.server");

    const { sld, tld } = parseDomainQuery(data.domain);
    const catalog = await engine.loadPricingCatalog("BRL", true);
    const entry = tld ? engine.findTldRecord(catalog, tld) : undefined;
    if (!sld || !entry || !entry.supportsRegistration) throw new Error("Extensão não disponível para registro pela Nexora.");

    let projectId: string | null = data.projectId ?? null;
    if (projectId) {
      const { data: proj } = await supabase.from("ai_builder_projects").select("id").eq("id", projectId).eq("user_id", userId).maybeSingle();
      if (!proj) throw new Error("Site não encontrado na sua conta.");
    }

    const availability = await checkAvailability(sld, entry.tld);
    if (availability.available === false && availability.source === "rdap") {
      throw new Error("Esse domínio acabou de ficar indisponível. Escolha outro.");
    }

    const writer = await domainOrdersWriter();
    const { data: order, error } = await writer
      .from("domain_orders")
      .insert({
        user_id: userId,
        domain: availability.domain,
        tld: entry.tld,
        kind: "registration",
        years: 1,
        amount_cents: 0,
        currency: "BRL",
        plan: await userPlan(supabase, userId),
        project_id: projectId,
        provider_cost_cents: 0,
        discount_cents: 0,
        subsidy_cents: 0,
        renewal_price_cents: 0,
        pricing: {},
        status: "PENDING_REGISTRATION",
        payment_status: "paid",
        paid_at: new Date().toISOString(),
        provider: entry.provider,
        idempotency_key: data.idempotencyKey,
        registrant: data.registrant,
      })
      .select("*")
      .single();

    if (error) {
      if ((error as { code?: string }).code === "23505") {
        const { data: dup } = await supabase.from("domain_orders").select("*").eq("user_id", userId).eq("idempotency_key", data.idempotencyKey).maybeSingle();
        if (dup) {
          if (dup.payment_status === "paid" && dup.domain_id) {
            return { order: dup, domainId: dup.domain_id, settled: true };
          }
          const settled = await settleDomainOrder({ orderId: dup.id, paymentId: `plan_claim:${userId}`, method: "plan_included" });
          return { order: dup, domainId: settled.domainId, settled: settled.settled };
        }
      }
      throw new Error("Não foi possível resgatar o domínio do plano.");
    }

    const settled = await settleDomainOrder({ orderId: order.id, paymentId: `plan_claim:${userId}`, method: "plan_included" });
    if (!settled.settled && settled.reason !== "already_settled") {
      throw new Error("Não foi possível conectar o domínio agora. Tente novamente em instantes.");
    }

    await logEvent(supabase, userId, { domain: availability.domain, projectId }, "plan_domain_claimed", "PAID_REGISTRATION", {
      domain_id: settled.domainId,
      order_id: order.id,
    });

    return {
      order,
      domainId: settled.domainId,
      settled: true,
      connectionStatus: settled.connectionStatus ?? null,
      sslStatus: settled.sslStatus ?? null,
      publicUrl: settled.publicUrl ?? null,
    };
  });


/** Conectar domínio externo já existente. */
export const connectExternalDomain = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ domain: z.string().trim().min(4).max(253), projectId: uuid.nullable().optional(), dnsMode: z.enum(["nexora", "external"]).default("external") }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    await assertDomainCapacity(supabase, userId);
    const brain = await import("./project-brains/domain-brain.server");
    const res = await brain.addManagedDomain(supabase, userId, { domain: data.domain, projectId: data.projectId ?? null });
    await supabase.from("custom_domains").update({ dns_mode: data.dnsMode, provider: "external" }).eq("id", res.domain.id).eq("user_id", userId);
    // Configuração automática (DNS/SSL/domínio principal do site) sem exigir ação manual.
    let auto: { status: string; sslStatus: string; publicUrl: string | null } | null = null;
    try {
      const { autoConfigureDomain } = await import("./domains/auto-provision.server");
      const r = await autoConfigureDomain({ domainId: res.domain.id, userId, projectId: data.projectId ?? null });
      if (r) auto = { status: r.status, sslStatus: r.sslStatus, publicUrl: r.publicUrl };
    } catch {
      /* a reconciliação automática conclui depois */
    }
    return { ...res, auto };
  });

/** Verificação (DNS + propriedade + SSL) real — reutiliza o Domain Brain. */
export const verifyDomainNow = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    const brain = await import("./project-brains/domain-brain.server");
    return brain.diagnoseDomain(supabase, userId, data.id);
  });

/** Conectar a um site / definir principal / renovação automática. */
export const updateDomainSettings = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: uuid,
        projectId: uuid.nullable().optional(),
        isPrimary: z.boolean().optional(),
        autoRenew: z.boolean().optional(),
        dnsMode: z.enum(["nexora", "external"]).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    const { data: row } = await supabase.from("custom_domains").select("*").eq("id", data.id).eq("user_id", userId).maybeSingle();
    if (!row) throw new Error("Domínio não encontrado.");

    if (data.projectId !== undefined && data.projectId) {
      const { data: proj } = await supabase.from("ai_builder_projects").select("id").eq("id", data.projectId).eq("user_id", userId).maybeSingle();
      if (!proj) throw new Error("Site não encontrado.");
    }
    const targetProject = data.projectId !== undefined ? data.projectId : row.project_id;
    if (data.isPrimary && targetProject) {
      await supabase.from("custom_domains").update({ is_primary: false }).eq("user_id", userId).eq("project_id", targetProject);
    }

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (data.projectId !== undefined) patch["project_id"] = data.projectId;
    if (data.isPrimary !== undefined) patch["is_primary"] = data.isPrimary;
    if (data.autoRenew !== undefined) patch["auto_renew"] = data.autoRenew;
    if (data.dnsMode !== undefined) patch["dns_mode"] = data.dnsMode;

    const { error } = await supabase.from("custom_domains").update(patch).eq("id", data.id).eq("user_id", userId);
    if (error) throw new Error("Não foi possível salvar as alterações.");
    await logEvent(supabase, userId, { id: data.id, domain: row.domain, projectId: targetProject }, "settings_updated", "info", patch);
    return { ok: true };
  });

export const removeDomain = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    const { data: row } = await supabase.from("custom_domains").select("domain").eq("id", data.id).eq("user_id", userId).maybeSingle();
    if (!row) throw new Error("Domínio não encontrado.");
    await supabase.from("custom_domains").delete().eq("id", data.id).eq("user_id", userId);
    await logEvent(supabase, userId, { domain: row.domain }, "domain_removed", "info", {});
    return { ok: true };
  });

/** Renovação idempotente (integra ao billing existente via domain_orders). */
export const renewDomain = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ id: uuid, years: z.number().int().min(1).max(5).default(1), idempotencyKey: z.string().trim().min(8).max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    const engine = await import("./domains/pricing-engine.server");
    const { providerRenew, friendlyError } = await import("./domains/provider-adapter.server");
    const { data: row } = await supabase.from("custom_domains").select("*").eq("id", data.id).eq("user_id", userId).maybeSingle();
    if (!row) throw new Error("Domínio não encontrado.");

    const { data: dup } = await supabase.from("domain_orders").select("*").eq("user_id", userId).eq("idempotency_key", data.idempotencyKey).maybeSingle();
    if (dup) return { order: dup, reused: true, message: null as string | null };

    const tld = row.domain.split(".").slice(1).join(".");
    const catalog = await engine.loadPricingCatalog("BRL", true);
    const entry = engine.findTldRecord(catalog, tld);
    const plan = await userPlan(supabase, userId);
    // Renovação usa o preço de renovação — nunca o promocional do 1º ano.
    const price = engine.calculateDomainPrice({
      domain: row.domain,
      tld,
      plan,
      kind: "renewal",
      years: data.years,
      catalog,
      promotions: await engine.loadActivePromotions("BRL"),
    });
    await engine.assertPriceIsSafe(price);

    const writer = await domainOrdersWriter();
    const { data: order, error: orderError } = await writer
      .from("domain_orders")
      .insert({
        user_id: userId,
        domain: row.domain,
        tld,
        kind: "renewal",
        years: data.years,
        amount_cents: price.renewalPrice * data.years,
        currency: price.currency,
        plan,
        provider_cost_cents: price.providerCost,
        discount_cents: price.discount,
        subsidy_cents: price.subsidy,
        renewal_price_cents: price.renewalPrice,
        pricing: price,
        status: "PENDING_REGISTRATION",
        provider: entry?.provider ?? "generic",
        idempotency_key: data.idempotencyKey,
        domain_id: row.id,
      })
      .select("*")
      .single();
    if (orderError || !order) throw new Error("Não foi possível iniciar a renovação. Nenhuma cobrança foi realizada.");


    const op = await providerRenew({ domain: row.domain, provider: (entry?.provider ?? "generic") as "generic" | "br", years: data.years });
    if (op.state === "ACTIVE") {
      const base = row.expires_at ? new Date(row.expires_at) : new Date();
      base.setFullYear(base.getFullYear() + data.years);
      await supabase.from("custom_domains").update({ expires_at: base.toISOString() }).eq("id", row.id).eq("user_id", userId);
    }
    await writer.from("domain_orders").update({ status: op.state, error_code: op.errorCode ?? null, updated_at: new Date().toISOString() }).eq("id", order.id);
    await logEvent(supabase, userId, { id: row.id, domain: row.domain }, "renewal_requested", op.state, { years: data.years });
    return { order: { ...order, status: op.state }, reused: false, message: op.errorCode ? friendlyError(op.errorCode) : null };
  });

/** Transferência (quando o TLD suportar). */
export const startDomainTransfer = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ domain: z.string().trim().min(4).max(253), authCode: z.string().trim().min(4).max(80), idempotencyKey: z.string().trim().min(8).max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    await domainAllowance(supabase, userId);
    const { parseDomainQuery, findTld } = await import("./domains/tld-catalog");
    const { providerTransfer, friendlyError } = await import("./domains/provider-adapter.server");
    const { sld, tld } = parseDomainQuery(data.domain);
    const entry = tld ? findTld(tld) : undefined;
    if (!sld || !entry) throw new Error("Extensão não suportada para transferência.");
    if (!entry.transferable) throw new Error(friendlyError("TLD_TRANSFER_UNSUPPORTED"));

    const { data: dup } = await supabase.from("domain_orders").select("*").eq("user_id", userId).eq("idempotency_key", data.idempotencyKey).maybeSingle();
    if (dup) return { order: dup, reused: true, message: null as string | null };

    const domain = `${sld}.${entry.tld}`;
    const op = await providerTransfer({ domain, provider: entry.provider, authCode: data.authCode });
    const writer = await domainOrdersWriter();
    const { data: order } = await writer
      .from("domain_orders")
      .insert({
        user_id: userId,
        domain,
        tld: entry.tld,
        kind: "transfer",
        years: 1,
        amount_cents: entry.renewCents,
        status: op.state,
        provider: entry.provider,
        idempotency_key: data.idempotencyKey,
        error_code: op.errorCode ?? null,
      })
      .select("*")
      .single();
    await logEvent(supabase, userId, { domain }, "transfer_requested", op.state, {});
    if (!op.ok) throw new Error(friendlyError(op.errorCode));
    return { order, reused: false, message: op.errorCode ? friendlyError(op.errorCode) : null };
  });

// ─── DNS ────────────────────────────────────────────────────────────────────

export const listDnsRecords = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ domainId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    const { data: rows } = await supabase
      .from("domain_dns_records")
      .select("*")
      .eq("user_id", userId)
      .eq("domain_id", data.domainId)
      .order("created_at", { ascending: true });
    return rows ?? [];
  });

export const upsertDnsRecord = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: uuid.optional(),
        domainId: uuid,
        type: z.enum(DNS_TYPES),
        name: z.string().trim().min(1).max(120).default("@"),
        value: z.string().trim().min(1).max(512),
        ttl: z.number().int().min(60).max(86400).default(3600),
        priority: z.number().int().min(0).max(65535).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    const { data: dom } = await supabase.from("custom_domains").select("id,domain").eq("id", data.domainId).eq("user_id", userId).maybeSingle();
    if (!dom) throw new Error("Domínio não encontrado.");
    if ((data.type === "MX" || data.type === "SRV") && (data.priority === null || data.priority === undefined)) {
      throw new Error("Informe a prioridade para este tipo de registro.");
    }
    if (data.type === "A" && !/^\d{1,3}(\.\d{1,3}){3}$/.test(data.value)) throw new Error("Informe um endereço IPv4 válido.");
    if (data.type === "AAAA" && !/^[0-9a-f:]{2,45}$/i.test(data.value)) throw new Error("Informe um endereço IPv6 válido.");
    if ((data.type === "CNAME" || data.type === "NS") && !/^[a-z0-9.-]{3,253}\.?$/i.test(data.value)) throw new Error("Informe um destino válido.");

    const payload = {
      user_id: userId,
      domain_id: data.domainId,
      type: data.type,
      name: data.name,
      value: data.value,
      ttl: data.ttl,
      priority: data.priority ?? null,
      updated_at: new Date().toISOString(),
    };
    if (data.id) {
      const { error } = await supabase.from("domain_dns_records").update(payload).eq("id", data.id).eq("user_id", userId);
      if (error) throw new Error("Não foi possível salvar o registro.");
    } else {
      const { error } = await supabase.from("domain_dns_records").insert(payload);
      if (error) throw new Error("Não foi possível criar o registro.");
    }
    await logEvent(supabase, userId, { id: data.domainId, domain: dom.domain }, "dns_updated", "info", { type: data.type, name: data.name });
    return { ok: true };
  });

export const deleteDnsRecord = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    await supabase.from("domain_dns_records").delete().eq("id", data.id).eq("user_id", userId);
    return { ok: true };
  });
