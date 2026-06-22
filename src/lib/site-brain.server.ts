/**
 * Nexora Site Brain — pipeline obrigatório antes de gerar qualquer site.
 *
 *  Prompt → Análise → Biblioteca Nexora → Plano por nicho → Nome inteligente
 *
 * Garante que toda geração:
 *  - Compreende o nicho/contexto;
 *  - Usa OBRIGATORIAMENTE a Biblioteca Nexora (componentes/refs);
 *  - Gera estrutura única por nicho;
 *  - NUNCA usa o prompt como título.
 */
import { aiGateway } from "./ai/gateway.server";

export type NicheKey =
  | "barbearia" | "salao" | "restaurante" | "pet" | "advogado"
  | "academia" | "clinica" | "ecommerce" | "mercado" | "app"
  | "saas" | "agencia" | "curso" | "imobiliaria" | "influencer"
  | "landing";

const NICHE_HINTS: Record<NicheKey, string[]> = {
  barbearia: ["barbearia", "barber", "barbeiro", "corte masculino"],
  salao: ["salão", "salao", "cabeleireiro", "estética", "estetica", "manicure", "beleza"],
  restaurante: ["restaurante", "bistrô", "bistro", "gastronom", "pizzaria", "hambúrguer", "hamburger", "delivery comida", "cafeteria", "café "],
  pet: ["pet", "petshop", "veterin", "banho e tosa", "cachorro", "gato"],
  advogado: ["advogad", "advocacia", "jurídic", "juridic", "escritório de direito"],
  academia: ["academia", "crossfit", "personal", "treino", "fitness", "musculação"],
  clinica: ["clínica", "clinica", "odontolog", "dentista", "médic", "medic", "fisioterap", "psicolog", "estética avançada"],
  ecommerce: ["ecommerce", "e-commerce", "loja online", "loja virtual", "marketplace", "produtos"],
  mercado: ["mercado", "hortifruti", "supermercado", "atacad"],
  app: ["app ", "aplicativo", "mobile app"],
  saas: ["saas", "plataforma", "software", "sistema", "dashboard"],
  agencia: ["agência", "agencia", "marketing digital", "tráfego", "trafego"],
  curso: ["curso", "infoprodut", "treinamento", "mentoria", "ebook"],
  imobiliaria: ["imobili", "imóv", "imov", "corretor", "aluguel"],
  influencer: ["influencer", "creator", "podcast", "youtuber", "personal brand"],
  landing: [],
};

const NICHE_SECTIONS: Record<NicheKey, string[]> = {
  barbearia:   ["hero", "diferenciais", "serviços com preços", "equipe", "galeria de cortes", "depoimentos", "agendamento", "localização", "contato whatsapp"],
  salao:       ["hero", "procedimentos", "equipe", "antes e depois", "depoimentos", "agendamento", "localização", "instagram"],
  restaurante: ["hero", "ambiente", "cardápio destaque", "menu completo", "fotos dos pratos", "reservas", "delivery", "localização", "contato"],
  pet:         ["hero", "serviços", "veterinário", "banho e tosa", "produtos", "depoimentos", "agendamento", "localização"],
  advogado:    ["hero", "áreas de atuação", "sobre o escritório", "diferenciais", "casos de sucesso", "perguntas frequentes", "consulta", "contato"],
  academia:    ["hero", "modalidades", "estrutura", "professores", "planos", "depoimentos", "aula experimental", "localização"],
  clinica:     ["hero", "especialidades", "equipe médica", "estrutura", "depoimentos", "agendamento", "convênios", "localização"],
  ecommerce:   ["hero", "produtos destaque", "categorias", "diferenciais", "depoimentos", "garantias", "cta compra"],
  mercado:     ["hero", "categorias", "ofertas da semana", "entrega", "lojas físicas", "app", "contato"],
  app:         ["hero", "funcionalidades", "demonstração", "como funciona", "depoimentos", "download", "faq"],
  saas:        ["hero", "problema", "solução", "funcionalidades", "integrações", "social proof", "preços", "faq", "cta"],
  agencia:     ["hero", "serviços", "metodologia", "cases", "resultados", "depoimentos", "proposta", "contato"],
  curso:       ["hero", "para quem é", "o que vai aprender", "módulos", "instrutor", "bônus", "depoimentos", "preço", "garantia", "faq", "cta"],
  imobiliaria: ["hero", "busca", "imóveis destaque", "regiões", "diferenciais", "depoimentos", "consultor", "contato"],
  influencer:  ["hero", "sobre", "trabalhos", "marcas", "mídia", "contato"],
  landing:     ["hero", "problema", "solução", "benefícios", "social proof", "demonstração", "oferta", "faq", "cta final"],
};

const NICHE_MOOD: Record<NicheKey, { palette: string; vibe: string }> = {
  barbearia:   { palette: "preto, dourado/cobre, off-white", vibe: "masculino, premium, vintage moderno" },
  salao:       { palette: "rosé, nude, dourado claro, off-white", vibe: "feminino, sofisticado, luxo leve" },
  restaurante: { palette: "tons quentes, terroso, dourado", vibe: "gastronômico, apetitoso, acolhedor" },
  pet:         { palette: "tons pastel quentes + azul ou verde", vibe: "afetivo, alegre, cuidadoso" },
  advogado:    { palette: "azul marinho, off-white, dourado discreto", vibe: "autoridade, confiança, sobriedade" },
  academia:    { palette: "preto + amarelo/verde/laranja vibrante", vibe: "energia, performance, ação" },
  clinica:     { palette: "branco, azul claro, verde menta", vibe: "limpo, profissional, confiável" },
  ecommerce:   { palette: "neutro + 1 cor de marca forte", vibe: "produto em destaque, conversão" },
  mercado:     { palette: "branco, vermelho/verde/laranja", vibe: "fresco, familiar, prático" },
  app:         { palette: "gradiente moderno + dark", vibe: "tech, fluido, inovador" },
  saas:        { palette: "dark + accent vibrante (violeta/ciano)", vibe: "tech premium tipo Linear/Stripe" },
  agencia:     { palette: "dark + accent ousado", vibe: "criativo, ousado, autoridade" },
  curso:       { palette: "dark + accent contrastante", vibe: "transformação, autoridade, urgência" },
  imobiliaria: { palette: "off-white, areia, verde oliva, marinho", vibe: "sofisticado, aspiracional" },
  influencer:  { palette: "alinhada à persona", vibe: "autoral, magnético, pessoal" },
  landing:     { palette: "dark premium", vibe: "Stripe/Linear, conversão direta" },
};

export interface PromptAnalysis {
  niche: NicheKey;
  subniche: string;
  audience: string;
  city: string;
  goal: string;
  offer: string;
  differentials: string[];
  tone: string;
  visualStyle: string;
  cta: string;
  businessType: string;
  brandHints: string[];
}

function detectNiche(prompt: string): NicheKey {
  const p = prompt.toLowerCase();
  for (const [key, hints] of Object.entries(NICHE_HINTS) as [NicheKey, string[]][]) {
    if (hints.some((h) => p.includes(h))) return key;
  }
  return "landing";
}

function detectCity(prompt: string): string {
  const m = prompt.match(/em\s+([A-ZÀ-Ý][a-zà-ÿ]+(?:\s+[A-ZÀ-Ý][a-zà-ÿ]+)*)/);
  return m?.[1] ?? "";
}

/** Heurística + LLM curto para enriquecer o briefing. Nunca falha. */
export async function analyzePrompt(prompt: string, userId: string): Promise<PromptAnalysis> {
  const niche = detectNiche(prompt);
  const city = detectCity(prompt);
  const base: PromptAnalysis = {
    niche,
    subniche: "",
    audience: "",
    city,
    goal: niche === "saas" ? "trial/lead" : niche === "ecommerce" ? "compra" : "agendamento/contato",
    offer: "",
    differentials: [],
    tone: NICHE_MOOD[niche].vibe,
    visualStyle: NICHE_MOOD[niche].palette,
    cta: "Fale no WhatsApp",
    businessType: niche,
    brandHints: [],
  };

  try {
    const { text } = await aiGateway.generate({
      userId,
      taskType: "simple",
      rateLimit: false,
      request: {
        temperature: 0.3,
        system:
          "Você é analista de briefings. Receba um prompt curto e devolva SOMENTE um JSON com: niche, subniche, audience, city, goal, offer, differentials (array), tone, visualStyle, cta, businessType, brandHints (3 a 6 sugestões curtas de nomes comerciais plausíveis em PT-BR, sem usar o prompt literal). Sem markdown. Sem comentários.",
        prompt: `Prompt: """${prompt}"""\nNicho detectado por heurística: ${niche}. Use isso como base.`,
      },
    });
    const raw = text.match(/\{[\s\S]*\}/)?.[0];
    if (raw) {
      const j = JSON.parse(raw.replace(/```json|```/g, "")) as Partial<PromptAnalysis>;
      return {
        ...base,
        ...j,
        niche: (j.niche && (j.niche as NicheKey) in NICHE_SECTIONS ? (j.niche as NicheKey) : niche),
        brandHints: Array.isArray(j.brandHints) ? j.brandHints.slice(0, 6) : [],
        differentials: Array.isArray(j.differentials) ? j.differentials.slice(0, 6) : [],
      };
    }
  } catch (err) {
    console.warn("[site-brain] analyzePrompt LLM falhou, usando heurística", err);
  }
  return base;
}

/** Busca componentes da Biblioteca Nexora para o nicho. */
export async function fetchNicheLibrary(niche: NicheKey) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("nexora_design_components")
      .select("name, category, niche, description, tags, ranking_score")
      .eq("status", "active")
      .or(`niche.eq.${niche},niche.eq.landing`)
      .order("ranking_score", { ascending: false })
      .limit(40);
    const { data: refs } = await supabaseAdmin
      .from("nexora_design_references")
      .select("title, niche, category, notes")
      .or(`niche.eq.${niche},niche.is.null`)
      .order("quality_score", { ascending: false })
      .limit(8);
    return { components: data ?? [], references: refs ?? [] };
  } catch (err) {
    console.warn("[site-brain] fetchNicheLibrary falhou", err);
    return { components: [], references: [] };
  }
}

/** Estrutura obrigatória de seções por nicho. */
export function sectionPlan(niche: NicheKey): string[] {
  return NICHE_SECTIONS[niche] ?? NICHE_SECTIONS.landing;
}

/** Detecta se a marca proposta é apenas o prompt e sugere alternativa. */
export function ensureBrand(candidate: string, prompt: string, hints: string[]): string {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  const c = norm(candidate);
  const p = norm(prompt);
  const looksLikePrompt =
    !c ||
    c.length > 40 ||
    c === p ||
    p.startsWith(c) ||
    c.startsWith("crie ") ||
    c.startsWith("faça ") ||
    c.startsWith("preciso ") ||
    /\b(site|landing|página|pagina|para uma?|de um|de uma)\b/.test(c);
  if (!looksLikePrompt) return candidate;
  const fromHints = hints.find((h) => h && h.length >= 3 && h.length <= 32);
  if (fromHints) return fromHints;
  return ""; // sinaliza para o caller renomear via LLM
}

export function briefingForPrompt(a: PromptAnalysis, lib: Awaited<ReturnType<typeof fetchNicheLibrary>>): string {
  const compSummary = lib.components
    .slice(0, 16)
    .map((c) => `- [${c.category}] ${c.name}${c.description ? `: ${c.description}` : ""}`)
    .join("\n");
  const refSummary = lib.references
    .slice(0, 6)
    .map((r) => `- ${r.title}${r.notes ? ` — ${r.notes}` : ""}`)
    .join("\n");
  const sections = sectionPlan(a.niche).join(" → ");

  return `
═══════════════════ BRIEFING ESTRATÉGICO NEXORA ═══════════════════
NICHO: ${a.niche}${a.subniche ? ` / ${a.subniche}` : ""}
PÚBLICO: ${a.audience || "não especificado"}
CIDADE: ${a.city || "não especificada"}
OBJETIVO: ${a.goal}
OFERTA: ${a.offer || "principal serviço do nicho"}
DIFERENCIAIS: ${a.differentials.join(", ") || "definir de forma plausível para o nicho"}
TOM: ${a.tone}
ESTILO VISUAL: ${a.visualStyle}
CTA PRINCIPAL: ${a.cta}
SUGESTÕES DE NOME (use UMA ou crie similar — JAMAIS o prompt literal): ${a.brandHints.join(" · ") || "criar nome comercial plausível"}

ESTRUTURA OBRIGATÓRIA (na ordem):
${sections}

BIBLIOTECA NEXORA — COMPONENTES SELECIONADOS PARA ESTE NICHO (use como inspiração estrutural OBRIGATÓRIA, 70% das decisões visuais devem vir daqui):
${compSummary || "(nenhum componente disponível — gerar do zero respeitando padrões premium)"}

REFERÊNCIAS DE DESIGN PARA O NICHO:
${refSummary || "(usar referências mentais: Stripe, Linear, Apple, Framer)"}

REGRAS DURAS:
- "brand" NUNCA pode ser o prompt. Use um nome comercial curto, memorável.
- Estrutura deve seguir a lista acima na ordem.
- Copy específica do nicho ${a.niche}, vocabulário real, sem genéricos.
- Paleta e tipografia coerentes com: ${a.visualStyle}.
═══════════════════════════════════════════════════════════════════
`.trim();
}
