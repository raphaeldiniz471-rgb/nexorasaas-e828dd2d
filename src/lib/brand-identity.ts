/**
 * NEXORA — BRAND IDENTITY EXTRACTION (regras 25–35)
 *
 * Antes de qualquer copy: QUEM É A MARCA? O nome informado pelo usuário é
 * soberano, preservado exatamente como foi escrito, e vira contexto global.
 * Quando o usuário não informa nome, usamos um placeholder editável — nunca
 * um nome inventado apresentado como real.
 */
import { extractExplicitBrandName, looksLikePromptSentence } from "./prompt-segmentation";

export type BrandIdentity = {
  /** Nome exatamente como o usuário escreveu (ou placeholder editável). */
  name: string;
  /** true quando o nome veio do prompt. */
  explicit: boolean;
  /** true quando `name` é um placeholder do tipo "[Nome da barbearia]". */
  placeholder: boolean;
  /** Tipo de negócio detectado ao redor do nome ("barbearia", "restaurante"...). */
  businessType: string;
};

/** Tipos de negócio que costumam preceder o nome próprio no prompt. */
const BUSINESS_WORDS = [
  "barbearia", "barber shop", "barbershop", "salao", "salão", "restaurante", "pizzaria",
  "lanchonete", "cafeteria", "padaria", "hamburgueria", "pet shop", "petshop", "clinica",
  "clínica", "consultorio", "consultório", "academia", "estudio", "estúdio", "studio",
  "loja", "imobiliaria", "imobiliária", "escritorio", "escritório", "empresa", "marca",
  "negocio", "negócio", "startup", "agencia", "agência", "hotel", "pousada", "bar",
  "mercado", "oficina", "escola", "curso", "spa", "buffet", "confeitaria", "floricultura",
];

const BUSINESS_RX = `\\b(?:${[...BUSINESS_WORDS].sort((a, b) => b.length - a.length).map((w) => w.replace(/\s/g, "\\s+")).join("|")})\\b`;

/** Palavra que nunca inicia um nome próprio de marca. */
const STOP_START =
  /^(?:que|com|para|onde|premium|moderno|moderna|simples|bonito|bonita|profissional|completo|completa|novo|nova|meu|minha|seu|sua|de|do|da|um|uma|o|a)$/i;

function clean(raw: string): string {
  return raw
    .replace(/["“”'`]/g, "")
    // Fim de frase encerra o nome: "Barbearia dos Cria. O objetivo..." → "Barbearia dos Cria".
    .replace(/[.!?;:]\s.*$/s, "")
    .replace(/\s+\b(IDENTIDADE|OBJETIVO|HERO|VISUAL|SERVI[ÇC]OS|CONTATO)\b.*$/, "")
    .replace(/[.,;:!?]+$/, "")
    .replace(/\s+\b(com|que|e\s+que|para|onde|usando|focad[oa]|voltad[oa]|preciso|quero)\b.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function valid(name: string): boolean {
  if (!name || name.length < 2 || name.length > 48) return false;
  if (STOP_START.test(name.split(/\s+/)[0] ?? "")) return false;
  if (looksLikePromptSentence(name) && !/^[\p{Lu}\p{N}]/u.test(name)) return false;
  return /[\p{L}]/u.test(name);
}

/** Padrões naturais: "para a barbearia Blackline Barber Club", "o Pet Shop Mundo Animal". */
const NATURAL_PATTERNS: RegExp[] = [
  // nome entre aspas em qualquer lugar
  /["“']([\p{Lu}\p{N}][^"”']{1,46})["”']/u,
  // tipo de negócio + nome próprio (capitalizado)
  new RegExp(
    String.raw`${BUSINESS_RX}\s+(?:chamad[oa]\s+)?([\p{Lu}][\p{L}\p{N}&.'’-]*(?:\s+(?:de|do|da|dos|das|e|&|[\p{Lu}][\p{L}\p{N}&.'’-]*)){0,4})`,
    "iu",
  ),
  // "para a/o <NOME EM CAIXA ALTA>"
  /(?:para|de|d[ao])\s+(?:a|o|as|os|minha|meu|nossa|nosso)?\s*([\p{Lu}\p{N}][\p{Lu}\p{N}&.'’-]{2,}(?:\s+[\p{Lu}\p{N}&.'’-]{2,}){0,4})\b/u,
];

/** Sequência em CAIXA ALTA com 2+ palavras (ex.: BLACKLINE BARBER CLUB). */
const ALLCAPS_RX = /\b([A-ZÀ-Ý][A-ZÀ-Ý0-9&.'-]{1,}(?:\s+[A-ZÀ-Ý0-9&.'-]{2,}){1,4})\b/;

function detectBusinessType(prompt: string): string {
  const m = prompt.match(new RegExp(BUSINESS_RX, "i"));
  return m ? m[0].replace(/\s+/g, " ").toLowerCase() : "";
}

const PLACEHOLDER_BY_TYPE: Record<string, string> = {
  barbearia: "[Nome da barbearia]",
  restaurante: "[Nome do restaurante]",
  "pet shop": "[Nome do pet shop]",
  petshop: "[Nome do pet shop]",
  clinica: "[Nome da clínica]",
  clínica: "[Nome da clínica]",
  loja: "[Nome da loja]",
  empresa: "[Nome da empresa]",
};

export function brandPlaceholder(businessType: string): string {
  return PLACEHOLDER_BY_TYPE[businessType] ?? (businessType ? `[Nome do ${businessType}]` : "[Nome do negócio]");
}

export function isBrandPlaceholder(name: string | null | undefined): boolean {
  return /^\s*\[.+\]\s*$/.test(String(name ?? ""));
}

/**
 * Lê o prompt inteiro e devolve a identidade nominal do projeto.
 * A escrita original (caixa alta, símbolos, espaços) é preservada.
 */
export function extractBrandIdentity(prompt: string): BrandIdentity {
  const raw = String(prompt || "").replace(/\s+/g, " ").trim();
  const businessType = detectBusinessType(raw);

  // 1) declaração explícita ("se chama", "o nome é", "chamada")
  const explicitName = extractExplicitBrandName(raw);
  if (explicitName && valid(explicitName)) {
    return { name: explicitName, explicit: true, placeholder: false, businessType };
  }

  // 1.05) "Aplicativo FinFlow", "App NexoraFinance", "Plataforma X", "Sistema X" (nome próprio logo após)
  const appNamed = raw.match(/^(?:\s*(?:[Cc]rie|[Cc]riar|[Ff]a[çc]a|[Qq]uero|[Pp]reciso de)\s+)?(?:(?:[Uu]ma?|[Oo]|[Aa])\s+)?(?:[Aa]plicativo|[Aa]pp|APP|[Pp]lataforma|[Ss]istema|[Ss]ite)\s+([\p{Lu}][\p{L}\p{N}]+)\b/u)?.[1];
  if (appNamed && valid(appNamed) && !STOP_START.test(appNamed)) {
    return { name: appNamed, explicit: true, placeholder: false, businessType };
  }

  // 1.1) nome entre aspas tem prioridade sobre siglas em caixa alta
  const quotedName = raw.match(NATURAL_PATTERNS[0])?.[1];
  if (quotedName && valid(clean(quotedName))) {
    return { name: clean(quotedName), explicit: true, placeholder: false, businessType };
  }

  // 2) caixa alta (marcas escritas assim são quase sempre o nome) — nunca sigla/medida de produto (FPS 30, 500MG)
  const caps = raw.match(ALLCAPS_RX)?.[1];
  if (caps && valid(clean(caps)) && !/\d/.test(caps)) {
    return { name: clean(caps), explicit: true, placeholder: false, businessType };
  }

  // 3) padrões naturais (tipo de negócio + nome próprio, aspas, "para a X")
  for (const rx of NATURAL_PATTERNS) {
    const found = raw.match(rx)?.[1];
    if (!found) continue;
    const name = clean(found);
    if (!valid(name)) continue;
    // Flag "i" deixa \p{Lu} aceitar minúscula: nome próprio precisa começar maiúsculo de verdade ("Mercado mensal" nunca vira marca).
    if (!/^[\p{Lu}\p{N}]/u.test(name)) continue;
    return { name, explicit: true, placeholder: false, businessType };
  }

  return { name: brandPlaceholder(businessType), explicit: false, placeholder: true, businessType };
}

/* ------------------------------------------------------------------ */
/* Validação final de identidade (regra 34)                            */
/* ------------------------------------------------------------------ */

const GENERIC_BRAND_RX =
  /\b(nossa empresa|seu neg[óo]cio|empresa x|studio x|barbearia premium|barbearia exemplo|barbearia xyz|sua marca|nome do site|profissional \d)\b/gi;

export type BrandAudit = { ok: boolean; issues: string[] };

/** Confere se o nome aparece com consistência em header, hero e footer. */
export function auditBrandConsistency(html: string, brand: string): BrandAudit {
  const issues: string[] = [];
  const doc = String(html || "");
  const has = (chunk: string) => chunk.toLowerCase().includes(brand.toLowerCase());
  const slice = (rx: RegExp) => doc.match(rx)?.[0] ?? "";

  if (!brand) return { ok: false, issues: ["nome do negócio ausente"] };
  if (!has(doc)) issues.push("o nome do negócio não aparece no site");
  const header = slice(/<header[\s\S]*?<\/header>/i);
  const footer = slice(/<footer[\s\S]*?<\/footer>/i);
  if (header && !has(header)) issues.push("header sem o nome do negócio");
  if (footer && !has(footer)) issues.push("footer sem o nome do negócio");
  if (new RegExp(GENERIC_BRAND_RX.source, "i").test(doc)) issues.push("nome genérico substituindo a marca");
  if (!isBrandPlaceholder(brand) && /\[Nome d[oa][^\]]*\]/i.test(doc)) {
    issues.push("placeholder de nome exposto mesmo com nome informado");
  }
  const title = slice(/<title>[\s\S]*?<\/title>/i);
  if (title && !has(title)) issues.push("SEO (title) sem o nome do negócio");
  return { ok: issues.length === 0, issues };
}

/** Corrige automaticamente nomes genéricos e placeholders remanescentes. */
export function enforceBrandConsistency(html: string, brand: string): string {
  if (!brand || isBrandPlaceholder(brand)) return html;
  return String(html || "")
    .replace(GENERIC_BRAND_RX, brand)
    .replace(/\[Nome d[oa][^\]]*\]/gi, brand);
}
