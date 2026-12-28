/**
 * NEXORA — CATÁLOGO DINÂMICO DE TLDs (client-safe).
 *
 * A interface NUNCA hardcoda extensões: ela lê deste catálogo, que declara o
 * provider responsável por cada TLD (permitindo adapter específico para .br).
 */
export type TldProvider = "generic" | "br";

export type TldEntry = {
  tld: string;
  provider: TldProvider;
  /** Preço de registro do 1º ano (centavos, BRL). */
  registerCents: number;
  /** Preço de renovação anual (centavos, BRL). */
  renewCents: number;
  /** Transferência suportada pelo provider. */
  transferable: boolean;
  featured?: boolean;
  note?: string;
};

export const TLD_CATALOG: TldEntry[] = [
  { tld: "com", provider: "generic", registerCents: 6990, renewCents: 8990, transferable: true, featured: true },
  { tld: "com.br", provider: "br", registerCents: 5990, renewCents: 5990, transferable: false, featured: true, note: "Exige CPF ou CNPJ válido (Registro.br)." },
  { tld: "net.br", provider: "br", registerCents: 5990, renewCents: 5990, transferable: false, note: "Exige CPF ou CNPJ válido (Registro.br)." },
  { tld: "org.br", provider: "br", registerCents: 5990, renewCents: 5990, transferable: false, note: "Exige CPF ou CNPJ válido (Registro.br)." },
  { tld: "org", provider: "generic", registerCents: 7490, renewCents: 8490, transferable: true },
  { tld: "net", provider: "generic", registerCents: 8490, renewCents: 9490, transferable: true },
  { tld: "info", provider: "generic", registerCents: 5490, renewCents: 11900, transferable: true },
  { tld: "biz", provider: "generic", registerCents: 7990, renewCents: 10900, transferable: true },
  { tld: "app", provider: "generic", registerCents: 9900, renewCents: 9900, transferable: true, featured: true },
  { tld: "dev", provider: "generic", registerCents: 8900, renewCents: 8900, transferable: true, featured: true },
  { tld: "ai", provider: "generic", registerCents: 49900, renewCents: 49900, transferable: true },
  { tld: "tech", provider: "generic", registerCents: 12900, renewCents: 24900, transferable: true },
  { tld: "cloud", provider: "generic", registerCents: 9900, renewCents: 12900, transferable: true },
  { tld: "store", provider: "generic", registerCents: 8900, renewCents: 29900, transferable: true },
  { tld: "shop", provider: "generic", registerCents: 8900, renewCents: 21900, transferable: true },
  { tld: "design", provider: "generic", registerCents: 19900, renewCents: 24900, transferable: true },
  { tld: "studio", provider: "generic", registerCents: 13900, renewCents: 17900, transferable: true },
];

export const findTld = (tld: string): TldEntry | undefined =>
  TLD_CATALOG.find((t) => t.tld === tld.replace(/^\./, "").toLowerCase());

/** TLDs sugeridos na busca (ordem determinística: destaques primeiro). */
export const suggestedTlds = (limit = 8): TldEntry[] =>
  [...TLD_CATALOG].sort((a, b) => Number(!!b.featured) - Number(!!a.featured)).slice(0, limit);

/**
 * Interpreta `minhaempresa` OU `minhaempresa.com.br` corretamente.
 * Retorna o label (sld) e o TLD quando informado.
 */
export function parseDomainQuery(raw: string): { sld: string; tld: string | null } {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "")
    .replace(/[^a-z0-9.-]/g, "");
  if (!clean) return { sld: "", tld: null };
  const known = TLD_CATALOG.map((t) => t.tld).sort((a, b) => b.length - a.length);
  for (const tld of known) {
    if (clean.endsWith(`.${tld}`)) return { sld: clean.slice(0, -(tld.length + 1)), tld };
  }
  const parts = clean.split(".").filter(Boolean);
  if (parts.length > 1) return { sld: parts.slice(0, -1).join("-"), tld: parts.at(-1)! };
  return { sld: parts[0] ?? "", tld: null };
}

export const brl = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
