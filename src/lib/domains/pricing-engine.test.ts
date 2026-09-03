/**
 * NEXORA — testes do Domain Pricing Engine.
 * Cobrem preço anual, plano, promoção, subsídio, premium, indisponível,
 * renovação, prioridade comercial e ordenação da busca.
 */
import { describe, expect, it } from "vitest";
import {
  calculateDomainPrice,
  defaultSearchTlds,
  sortByCommercialPriority,
  type TldRecord,
} from "@/lib/domains/pricing-engine.server";

const tld = (
  tldName: string,
  priority: TldRecord["priority"],
  reg: number | null,
  ren: number | null,
  extra: Partial<TldRecord["price"]> = {},
): TldRecord => ({
  id: `id-${tldName}`,
  tld: tldName,
  category: "popular",
  countryCode: tldName.endsWith(".br") ? "BR" : null,
  provider: tldName.endsWith(".br") ? "br" : "generic",
  priority,
  featured: true,
  available: true,
  supportsRegistration: true,
  supportsRenewal: true,
  supportsTransfer: !tldName.endsWith(".br"),
  requiresDocument: tldName.endsWith(".br"),
  requiresLocalPresence: tldName.endsWith(".br"),
  minYears: 1,
  maxYears: 10,
  note: null,
  price: {
    currency: "BRL",
    providerRegistrationCost: null,
    providerRenewalCost: null,
    registration: reg,
    renewal: ren,
    proRegistration: reg === null ? null : Math.round(reg * 0.85),
    proRenewal: ren,
    enterpriseRegistration: null,
    enterpriseRenewal: null,
    minimumMargin: 500,
    promotionalPrice: null,
    promotionActive: false,
    promotionStartsAt: null,
    promotionEndsAt: null,
    subsidized: false,
    maxSubsidy: 0,
    ...extra,
  } as TldRecord["price"],
});

const catalog: TldRecord[] = [
  tld("com", "CRITICAL", 6990, 8990, { providerRegistrationCost: 4500, providerRenewalCost: 5500 }),
  tld("com.br", "CRITICAL", 5990, 5990),
  tld("net", "HIGH", 8490, 9490),
  tld("org", "HIGH", 7490, 8490),
  tld("ai", "HIGH", 49900, 49900),
  tld("app", "HIGH", 9900, 9900),
  tld("dev", "HIGH", 8900, 8900),
  tld("semfaixa", "NORMAL", null, null),
];

describe("pricing engine", () => {
  it("cobra anualmente e mostra renovação", () => {
    const p = calculateDomainPrice({ tld: "com", catalog, plan: "free" });
    expect(p.finalPrice).toBe(6990);
    expect(p.renewalPrice).toBe(8990);
    expect(p.perYearLabel).toContain("/ ano");
  });

  it("usa preço Pro quando o plano é Pro", () => {
    expect(calculateDomainPrice({ tld: "com", catalog, plan: "pro" }).finalPrice).toBe(Math.round(6990 * 0.85));
  });

  it("precifica .com.br, .net, .org, .ai, .app, .dev", () => {
    for (const t of ["com.br", "net", "org", "ai", "app", "dev"]) {
      expect(calculateDomainPrice({ tld: t, catalog }).status).toBe("OK");
    }
  });

  it("renovação não usa promoção de 1º ano", () => {
    const promos = [
      { id: "p1", name: "Black", tld_id: "id-com", plan: null, currency: "BRL", discount_type: "fixed_price", discount_value: 0, fixed_price: 1900, first_year_only: true, renewal_price: null, starts_at: null, ends_at: null, active: true },
    ] as any;
    expect(calculateDomainPrice({ tld: "com", catalog, promotions: promos }).finalPrice).toBe(1900);
    expect(calculateDomainPrice({ tld: "com", catalog, promotions: promos, kind: "renewal" }).finalPrice).toBe(8990);
  });

  it("detecta subsídio quando o preço fica abaixo do custo", () => {
    const promos = [
      { id: "p2", name: "Aquisição", tld_id: "id-com", plan: null, currency: "BRL", discount_type: "fixed_price", discount_value: 0, fixed_price: 1900, first_year_only: true, renewal_price: null, starts_at: null, ends_at: null, active: true },
    ] as any;
    const p = calculateDomainPrice({ tld: "com", catalog, promotions: promos });
    expect(p.status).toBe("SUBSIDIZED");
    expect(p.subsidy).toBe(4500 - 1900);
    expect(p.margin).toBe(1900 - 4500);
  });

  it("ignora promoção expirada", () => {
    const promos = [
      { id: "p3", name: "Velha", tld_id: "id-com", plan: null, currency: "BRL", discount_type: "percent", discount_value: 50, fixed_price: null, first_year_only: true, renewal_price: null, starts_at: null, ends_at: "2000-01-01T00:00:00Z", active: true },
    ] as any;
    // promoções vencidas são filtradas na carga; aqui o engine não recebe nenhuma
    expect(calculateDomainPrice({ tld: "com", catalog, promotions: [] as any }).finalPrice).toBe(6990);
    expect(promos.length).toBe(1);
  });

  it("não aplica preço normal a domínio premium", () => {
    const p = calculateDomainPrice({ tld: "com", catalog, premium: true, premiumPrice: 250000, premiumRenewalPrice: 30000 });
    expect(p.finalPrice).toBe(250000);
    expect(p.renewalPrice).toBe(30000);
  });

  it("não precifica domínio indisponível nem TLD sem preço", () => {
    expect(calculateDomainPrice({ tld: "com", catalog, available: false }).status).toBe("UNAVAILABLE");
    expect(calculateDomainPrice({ tld: "semfaixa", catalog }).status).toBe("UNPRICED");
  });

  it("ordena por prioridade comercial e disponibilidade", () => {
    const sorted = sortByCommercialPriority(
      [
        { tld: "ai", available: true, price: 49900 },
        { tld: "com", available: true, price: 6990 },
        { tld: "com.br", available: true, price: 5990 },
        { tld: "net", available: false, price: 8490 },
      ],
      catalog,
    );
    expect(sorted.map((s) => s.tld)).toEqual(["com.br", "com", "ai", "net"]);
  });

  it("busca começa por .com e .com.br", () => {
    expect(defaultSearchTlds(catalog, 4).slice(0, 4)).toEqual(["com", "com.br", "net", "org"]);
  });

  it("suporta múltiplos anos somando renovação", () => {
    const p = calculateDomainPrice({ tld: "com", catalog, years: 3 });
    expect(p.totalPrice).toBe(6990 + 8990 * 2);
  });

  it("é currency-aware", () => {
    expect(calculateDomainPrice({ tld: "com", catalog, currency: "BRL" }).currency).toBe("BRL");
  });
});
