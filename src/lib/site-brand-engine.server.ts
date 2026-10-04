/**
 * Brand Engine — gera nomes comerciais reais por nicho.
 * NUNCA usa palavras do prompt do usuário.
 */
import { aiGateway } from "./ai/gateway.server";
import { looksLikePromptSentence } from "./prompt-segmentation";
import { runWithQualityGate, QualityGateFailure, evaluateBrand, logQualityFallback } from "./quality-gate.server";
import type { NicheKey, PromptAnalysis } from "./site-brain.server";

const POOLS: Record<NicheKey, string[]> = {
  barbearia: [
    "Barbearia", "Barbearia Pro", "Barbearia Premium",
    "Black Crown Barber", "Prime Barber Club", "Elite Barber House",
    "Norte Barbearia", "Rua 13 Barber", "Lobo & Lâmina",
    "Studio Navalha", "Sete Barber Co.", "Caminho dos Barbeiros",
  ],

  salao: [
    "Salão Bella", "Salão de Beleza Premium", "Studio Beleza",
    "Atelier Belle", "Casa Lumière", "Studio Rosé",
    "Maison Belíssima", "Avenida Beauty", "Lirio Studio",
    "Nove e Meia Beauty", "Sala 7 Beleza",
  ],
  restaurante: [
    "Restaurante Sabor", "Restaurante Premium", "Casa do Sabor",
    "Mesa 9", "Forno & Sal", "Cantina dos Reis",
    "Vermelho Restaurante", "Cozinha de Bairro", "Pátio Norte",
    "Salgada Cozinha", "Casa Tomate",
  ],
  pet: [
    "Petshop", "Petshop Premium", "Pet Care Vida",
    "Au Au Club", "Patinhas Felizes", "Casa Pelúcia",
    "Rua dos Cães", "Petit Pet", "Toca & Tosa",
  ],
  advogado: [
    "Advocacia Justa", "Advocacia Premium", "Escritório Jurídico Vida",
    "Aliança Advocacia", "Norte Legal", "Marco & Associados",
    "Diretiva Jurídico", "Mérito Sociedade de Advogados", "Pretório Legal",
  ],
  academia: [
    "Academia Vida", "Academia Premium", "Studio Fitness",
    "Forge Fit", "Box 27", "Norte Strong",
    "Fábrica do Treino", "União Academia", "Aço & Suor",
  ],
  clinica: [
    "Clínica Vida", "Clínica Premium", "Dentista Vida",
    "Clínica Vértice", "Núcleo Saúde", "Atrium Clínica",
    "Casa Saúde", "Mente & Corpo", "Vivo Centro Médico",
  ],
  ecommerce: [
    "Loja Premium", "Loja Vida", "Store Prime",
    "Loja Norte", "Casa Trezze", "Pátio Store",
    "Maré Shop", "Ipê Comércio", "Avenida Treze",
  ],
  mercado: [
    "Mercado Vida", "Mercado Premium", "Supermercado Bairro",
    "Mercado Norte", "Praça do Bairro", "Feira & Cia",
    "Hortifruti do Zé", "Mercado 7",
  ],
  app: [
    "App Vida", "App Premium", "Aplicativo Prime",
    "Orbit App", "Lumen", "Nodo",
    "Carta App", "Vetor Mobile", "Praticus",
  ],
  saas: [
    "Plataforma Vida", "Plataforma Premium", "Sistema Prime",
    "Linear Flow", "Acuity Cloud", "Norte Cloud",
    "Vetor SaaS", "Praxis", "Cortex Stack",
  ],
  agencia: [
    "Agência Vida", "Agência Premium", "Studio Criativo",
    "Estúdio Norte", "Coletivo Treze", "Marco Agência",
    "Pulso Digital", "Casa Treze", "Linha Criativa",
  ],
  curso: [
    "Escola Vida", "Curso Premium", "Academia do Saber",
    "Academia Norte", "Método Treze", "Trilha Pro",
    "Escola Pulso", "Curso Vértice",
  ],
  imobiliaria: [
    "Imobiliária Vida", "Imobiliária Premium", "Casa Prime",
    "Casa Norte Imóveis", "Pátio Imóveis", "Marco Imóveis",
    "Avenida Treze Imóveis", "Lar & Cia",
  ],
  influencer: [
    "Studio Pessoal", "Marca Premium", "Persona Vida",
    "Estúdio Pessoal", "Marca Norte", "Voz Treze",
    "Persona Studio",
  ],
  landing: [
    "Estúdio Vida", "Marca Premium", "Prime Studio",
    "Norte", "Vértice", "Linear Studio",
    "Praxis", "Pulso",
  ],
};

function tokenize(s: string): Set<string> {
  return new Set(
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 4),
  );
}

/** Retorna true se o "brand" reaproveita palavras significativas do prompt. */
export function brandLeaksPrompt(brand: string, prompt: string): boolean {
  if (!brand) return true;
  const b = tokenize(brand);
  const p = tokenize(prompt);
  if (b.size === 0) return true;
  let overlap = 0;
  for (const t of b) if (p.has(t)) overlap++;
  // se >=50% dos tokens significativos da marca vieram do prompt → vazou
  return overlap / b.size >= 0.5;
}

const GENERIC_BRANDS =
  /^(novo\s+(site|projeto)|projeto(\s+\d+)?|sem\s+nome|untitled|new\s+project|default|meu\s+site)$/i;

/** Nome genérico de projeto nunca pode virar marca do site. */
export function isGenericBrand(brand: string | null | undefined): boolean {
  const b = (brand ?? "").trim();
  // Frase de pedido ("usa essa imagem como fundo") nunca é marca válida.
  return !b || b.length < 3 || GENERIC_BRANDS.test(b) || looksLikePromptSentence(b);
}

/** Garante um nome real por nicho quando a marca recebida é genérica. */
export function resolveBrandName(brand: string | null | undefined, niche: string, seed: string, locked = false): string {
  // Marca explícita do usuário (Site State) é soberana: nunca troca por pool.
  if (locked && brand && brand.trim()) return brand.trim();
  if (!isGenericBrand(brand)) return (brand as string).trim();
  const key = (niche in POOLS ? niche : "landing") as NicheKey;
  return pickBrandFromPool(key, seed || niche);
}

/** Escolhe um nome do pool de forma determinística (sem LLM). */
export function pickBrandFromPool(niche: NicheKey, seed: string): string {
  const pool = POOLS[niche] ?? POOLS.landing;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return pool[Math.abs(h) % pool.length];
}


/**
 * Gera um nome comercial garantidamente diferente do prompt.
 * Tenta LLM primeiro; cai em pool determinístico se LLM ecoar o prompt.
 */
export async function generateBrandName(
  analysis: PromptAnalysis,
  prompt: string,
  userId: string,
  seed: string,
): Promise<string> {
  const startedAt = Date.now();
  try {
    const gate = await runWithQualityGate<string>({
      flow: "site-brand-engine",
      userId,
      minScore: 70,
      maxAttempts: 2,
      meta: { niche: analysis.niche },
      generate: async (attempt, previous) => {
        const reinforcement = previous
          ? `\n\nTentativa ${attempt}. Reprovado. Corrigir: ${previous.report.issues.map((i) => i.message).join("; ")}. NÃO use o nome do nicho cru nem placeholders.`
          : "";
        const { text } = await aiGateway.generate({
          userId,
          taskType: "simple",
          ruleCategory: "brain:projects",
          rateLimit: false,
          request: {
            temperature: 1.0,
            system:
              "Devolva SOMENTE um nome comercial curto (1-3 palavras), memorável, em PT-BR ou inglês. " +
              "Sem aspas, sem pontuação, sem frase explicativa, sem o nome do nicho cru. " +
              "PROIBIDO usar qualquer palavra do prompt do usuário (você não recebe o prompt — invente do zero).",
            prompt: `Nicho: ${analysis.niche}. Estilo visual: ${analysis.visualStyle}. Cidade: ${analysis.city || "—"}. Sugestões aceitas: ${(analysis.brandHints ?? []).join(" · ") || "—"}.${reinforcement}`,
          },
        });
        return text
          .replace(/["'.\n`]/g, "")
          .trim()
          .split(/\s+/)
          .slice(0, 3)
          .join(" ");
      },
      evaluate: (brand) => {
        const rep = evaluateBrand(brand, { niche: analysis.niche });
        if (brand && brandLeaksPrompt(brand, prompt)) {
          rep.issues.push({ code: "brand_leaks_prompt", message: "brand contém palavras do prompt", weight: 40 });
          rep.score = Math.max(0, rep.score - 40);
          rep.passed = rep.score >= 70;
        }
        return rep;
      },
    });
    return gate.output;
  } catch (err) {
    if (err instanceof QualityGateFailure) {
      await logQualityFallback({
        flow: "site-brand-engine",
        userId,
        reason: "quality-gate-failed",
        attempts: err.attempts,
        score: err.report.score,
        issues: err.report.issues,
        startedAt,
        meta: { niche: analysis.niche, fallback: "pool" },
      });
    } else {
      console.warn("[brand-engine] LLM falhou", err);
      await logQualityFallback({ flow: "site-brand-engine", userId, reason: `error: ${String(err).slice(0, 160)}`, startedAt, meta: { fallback: "pool" } });
    }
    return pickBrandFromPool(analysis.niche, seed + analysis.niche);
  }
}
