/**
 * NEXORA FINANCE AI — categorização com aprendizado.
 * Regras aprendidas do próprio usuário têm prioridade sobre heurística.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type Db = SupabaseClient<Database>;

const HEURISTICS: Array<[RegExp, string]> = [
  [/ifood|restaurante|lanche|padaria|mercado|supermerc|pizza|burger|cafe|hortifruti|acai/i, "alimentacao"],
  [/uber|99app|99 |taxi|combust|posto|gasolina|estacion|onibus|metro|pedagio/i, "transporte"],
  [/aluguel|condominio|luz|energia|agua|gas|internet|iptu|cemig|copasa|enel/i, "moradia"],
  [/farmacia|drogaria|hospital|clinica|medic|dentista|plano de saude|unimed|laborator/i, "saude"],
  [/escola|faculdade|curso|universidade|mensalidade escolar|livraria/i, "educacao"],
  [/cinema|bar |pub|show|ingresso|balada|jogo|steam|playstation|xbox/i, "lazer"],
  [/netflix|spotify|prime video|disney|hbo|max |assinatura|youtube premium|icloud|google one/i, "assinaturas"],
  [/magalu|americanas|mercado livre|shopee|amazon|shein|loja|aliexpress/i, "compras"],
  [/vivo|claro|tim |oi |telefone|celular|boleto|fatura|conta de/i, "contas"],
  [/barbe|salao|manicure|lavanderia|servico|assistencia|oficina/i, "servicos"],
  [/hotel|pousada|airbnb|passagem|latam|gol |azul |viagem|booking/i, "viagens"],
  [/pix|ted|doc |transfer|transferencia/i, "transferencias"],
  [/imposto|darf|inss|receita federal|tributo|das /i, "impostos"],
];

export function signatureOf(description: string, merchant?: string | null): string {
  return (merchant || description)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[0-9]{2,}/g, "")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

export type CategoryIndex = {
  bySlug: Map<string, string>;
  rules: Map<string, string>;
};

export async function loadCategoryIndex(db: Db, userId: string): Promise<CategoryIndex> {
  const [{ data: cats }, { data: rules }] = await Promise.all([
    db.from("financial_categories").select("id, slug").or(`user_id.is.null,user_id.eq.${userId}`),
    db.from("financial_category_rules").select("pattern, category_id").eq("user_id", userId),
  ]);
  return {
    bySlug: new Map((cats ?? []).map((c) => [c.slug, c.id])),
    rules: new Map((rules ?? []).map((r) => [r.pattern, r.category_id])),
  };
}

/** Retorna o id da categoria e a origem da decisão. */
export function categorizeTransaction(
  index: CategoryIndex,
  input: { description: string; merchant?: string | null; providerCategory?: string | null },
): { categoryId: string | null; source: "learned" | "auto" | "unknown" } {
  const sig = signatureOf(input.description, input.merchant);
  const learned = index.rules.get(sig);
  if (learned) return { categoryId: learned, source: "learned" };

  const text = `${input.description} ${input.merchant ?? ""} ${input.providerCategory ?? ""}`;
  for (const [re, slug] of HEURISTICS) {
    if (re.test(text)) {
      const id = index.bySlug.get(slug);
      if (id) return { categoryId: id, source: "auto" };
    }
  }
  const fallback = index.bySlug.get("outros") ?? null;
  return { categoryId: fallback, source: fallback ? "auto" : "unknown" };
}

/** Correção do usuário passa a valer para os próximos lançamentos. */
export async function learnCorrection(
  db: Db,
  userId: string,
  input: { description: string; merchant?: string | null; categoryId: string },
): Promise<void> {
  const pattern = signatureOf(input.description, input.merchant);
  if (!pattern) return;
  const { data: existing } = await db
    .from("financial_category_rules")
    .select("id, hits")
    .eq("user_id", userId)
    .eq("pattern", pattern)
    .maybeSingle();
  if (existing) {
    await db
      .from("financial_category_rules")
      .update({ category_id: input.categoryId, hits: (existing.hits ?? 1) + 1 })
      .eq("id", existing.id);
  } else {
    await db
      .from("financial_category_rules")
      .insert({ user_id: userId, pattern, category_id: input.categoryId });
  }
}
