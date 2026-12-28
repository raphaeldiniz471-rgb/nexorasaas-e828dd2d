/**
 * NEXORA — SINCRONIZAÇÃO DE CATÁLOGO/CUSTOS COM O PROVIDER (server-only).
 *
 * Nunca inventa custo: sem pricing API configurada, a sincronização registra
 * que os custos permanecem DESCONHECIDOS (null) em vez de estimar valores.
 */
import { invalidatePricingCache, raisePricingAlert } from "./pricing-engine.server";

export type ProviderTldPricing = {
  tld: string;
  provider: string;
  currency: string;
  registrationCost: number; // centavos
  renewalCost: number; // centavos
  supportsRegistration?: boolean;
  supportsTransfer?: boolean;
  minimumYears?: number;
};

type SyncResult = { synced: number; skipped: number; source: "provider_api" | "not_configured" };

async function fetchProviderPricing(): Promise<ProviderTldPricing[] | null> {
  const url = process.env["DOMAIN_PRICING_API_URL"];
  const key = process.env["DOMAIN_REGISTRAR_API_KEY"];
  if (!url || !key) return null;
  try {
    const res = await fetch(url, { headers: { authorization: `Bearer ${key}`, accept: "application/json" } });
    if (!res.ok) return null;
    const json = (await res.json()) as { items?: ProviderTldPricing[] };
    return Array.isArray(json.items) ? json.items : null;
  } catch {
    return null;
  }
}

/** Importa/atualiza custos reais do provider e dispara alertas de variação. */
export async function syncProviderPricing(actorId?: string | null): Promise<SyncResult> {
  const items = await fetchProviderPricing();
  if (!items) {
    await raisePricingAlert({
      tld: null,
      kind: "provider_pricing_unavailable",
      severity: "info",
      message: "Pricing API do registrador não configurada — custos permanecem desconhecidos.",
    });
    return { synced: 0, skipped: 0, source: "not_configured" };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let synced = 0;
  let skipped = 0;

  for (const item of items) {
    const { data: tldRow } = await supabaseAdmin
      .from("domain_tlds")
      .select("id, tld")
      .eq("normalized_tld", item.tld.replace(/^\./, "").toLowerCase())
      .maybeSingle();
    if (!tldRow) {
      skipped += 1;
      continue;
    }
    const { data: priceRow } = await supabaseAdmin
      .from("domain_prices")
      .select("*")
      .eq("tld_id", (tldRow as any).id)
      .eq("currency", item.currency)
      .maybeSingle();

    const prev = (priceRow as any) ?? null;
    if (prev && prev.provider_registration_cost !== null && prev.provider_registration_cost !== item.registrationCost) {
      await supabaseAdmin.from("domain_price_audit").insert({
        tld_id: (tldRow as any).id,
        tld: (tldRow as any).tld,
        field: "provider_registration_cost",
        previous_value: prev.provider_registration_cost,
        new_value: item.registrationCost,
        currency: item.currency,
        changed_by: actorId ?? null,
        reason: "sincronização com o provider",
      } as never);
      if (item.registrationCost > prev.provider_registration_cost) {
        await raisePricingAlert({
          tld: (tldRow as any).tld,
          kind: "provider_cost_increased",
          message: `Custo do provider aumentou em .${(tldRow as any).tld}.`,
          detail: { from: prev.provider_registration_cost, to: item.registrationCost },
        });
      }
    }

    if (prev) {
      await supabaseAdmin
        .from("domain_prices")
        .update({
          provider_registration_cost: item.registrationCost,
          provider_renewal_cost: item.renewalCost,
          updated_at: new Date().toISOString(),
        } as never)
        .eq("id", prev.id);
      const nexoraPrice = prev.nexora_registration_price;
      if (nexoraPrice !== null && nexoraPrice < item.registrationCost && !prev.subsidized) {
        await raisePricingAlert({
          tld: (tldRow as any).tld,
          kind: "price_below_cost",
          severity: "critical",
          message: `Preço de .${(tldRow as any).tld} ficou abaixo do custo do provider sem subsídio configurado.`,
          detail: { price: nexoraPrice, cost: item.registrationCost },
        });
      }
    } else {
      await supabaseAdmin.from("domain_prices").insert({
        tld_id: (tldRow as any).id,
        provider: item.provider,
        currency: item.currency,
        provider_registration_cost: item.registrationCost,
        provider_renewal_cost: item.renewalCost,
      } as never);
    }
    synced += 1;
  }

  invalidatePricingCache();
  return { synced, skipped, source: "provider_api" };
}
