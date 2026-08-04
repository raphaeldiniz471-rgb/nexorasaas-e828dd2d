/**
 * NEXORA — QUALITY BRAIN (validação semântica profunda).
 *
 * Segunda camada sobre o Quality Gate estrutural. Executa APÓS o gate
 * aprovar a estrutura, e avalia dimensões subjetivas (clareza, profundidade,
 * profissionalismo, originalidade, valor comercial, alinhamento).
 *
 * - Independente e reutilizável.
 * - Nunca substitui o Quality Gate estrutural.
 * - Fallback heurístico se a IA falhar (nunca aprova por omissão).
 */
import { aiGateway } from "@/lib/ai/gateway.server";

export interface SemanticDimensions {
  clarity: number;
  depth: number;
  professionalism: number;
  originality: number;
  businessValue: number;
  objectiveAlignment: number;
}

export interface SemanticReport {
  semanticScore: number; // 0..100
  passed: boolean;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  dimensions: SemanticDimensions;
  /** true se veio do fallback heurístico (IA indisponível). */
  fallback?: boolean;
}

export interface SemanticEvalInput {
  output: unknown;
  flow: string;
  brain: string;
  objective: string;
  context?: string;
  userId?: string;
  /** Nota mínima para aprovar (default 70). */
  minScore?: number;
  /** Serializador custom → texto avaliável. */
  serialize?: (output: unknown) => string;
}

const DIM_KEYS: (keyof SemanticDimensions)[] = [
  "clarity", "depth", "professionalism", "originality", "businessValue", "objectiveAlignment",
];

function safeString(v: unknown, max = 12000): string {
  if (v == null) return "";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > max ? s.slice(0, max) + "…[trunc]" : s;
}

function clamp(n: unknown): number {
  const x = Number(n);
  if (!Number.isFinite(x)) return 0;
  return Math.max(0, Math.min(100, Math.round(x)));
}

function extractJson(text: string): string {
  const m = text.match(/```json\s*([\s\S]*?)```/i) || text.match(/```\s*([\s\S]*?)```/);
  return (m ? m[1] : text).trim();
}

function heuristicReport(text: string, objective: string): SemanticReport {
  const len = text.trim().length;
  const words = text.split(/\s+/).filter(Boolean).length;
  const hasNums = /\d/.test(text);
  const hasStruct = /[:•\-]|\n\s*\n/.test(text);
  const objTokens = objective.toLowerCase().split(/\W+/).filter((t) => t.length > 3).slice(0, 8);
  const hit = objTokens.filter((t) => text.toLowerCase().includes(t)).length;
  const alignment = objTokens.length ? Math.round((hit / objTokens.length) * 100) : 60;
  const depth = clamp(Math.min(100, words / 3));
  const clarity = hasStruct ? 70 : 55;
  const prof = /(dashboard|módulo|pipeline|integraç|cliente|receita|kpi)/i.test(text) ? 70 : 55;
  const orig = /lorem|placeholder|coloque aqui/i.test(text) ? 20 : 60;
  const biz = hasNums && depth > 50 ? 65 : 50;
  const dims: SemanticDimensions = {
    clarity, depth, professionalism: prof, originality: orig,
    businessValue: biz, objectiveAlignment: clamp(alignment),
  };
  const semanticScore = clamp(
    Object.values(dims).reduce((a, b) => a + b, 0) / DIM_KEYS.length,
  );
  const weaknesses: string[] = [];
  if (depth < 60) weaknesses.push("Baixa profundidade");
  if (clarity < 60) weaknesses.push("Estrutura pouco clara");
  if (alignment < 60) weaknesses.push("Baixo alinhamento ao objetivo");
  if (biz < 60) weaknesses.push("Baixo valor comercial");
  const recommendations = weaknesses.map((w) => `Melhorar: ${w.toLowerCase()}`);
  return {
    semanticScore,
    passed: semanticScore >= 70,
    strengths: [],
    weaknesses,
    recommendations,
    dimensions: dims,
    fallback: true,
  };
}

const SYSTEM_PROMPT = `Você é o QUALITY BRAIN da Nexora — avaliador SEMÂNTICO independente.
Sua função é atribuir notas 0..100 em 6 dimensões da resposta gerada por outro subcérebro:

- clarity (clareza, objetivo bem definido, comunicação profissional)
- depth (profundidade estratégica, regras de negócio, completude)
- professionalism (padrão SaaS premium, linguagem empresarial)
- originality (não genérico, não copiado, não repetitivo)
- businessValue (potencial comercial, resolve dor real, diferenciação)
- objectiveAlignment (resolve o pedido inicial, respeita nicho e contexto)

Regras:
- Responda APENAS JSON puro (sem markdown, sem comentários).
- Notas inteiras 0..100.
- Liste 1-4 strengths, 1-4 weaknesses e 1-4 recommendations (frases curtas em pt-BR).
- Seja rigoroso: respostas genéricas, templates copiados ou soluções rasas recebem <60.

Formato:
{
  "dimensions": {"clarity","depth","professionalism","originality","businessValue","objectiveAlignment"},
  "strengths": [...],
  "weaknesses": [...],
  "recommendations": [...]
}`;

export async function evaluateSemanticQuality(input: SemanticEvalInput): Promise<SemanticReport> {
  const minScore = input.minScore ?? 70;
  const text = (input.serialize ? input.serialize(input.output) : safeString(input.output));
  if (!text || text.trim().length < 8) {
    return {
      semanticScore: 0, passed: false, strengths: [],
      weaknesses: ["Saída vazia ou muito curta"],
      recommendations: ["Gerar conteúdo com profundidade mínima"],
      dimensions: { clarity: 0, depth: 0, professionalism: 0, originality: 0, businessValue: 0, objectiveAlignment: 0 },
    };
  }

  try {
    const res = await aiGateway.generate({
      userId: input.userId ?? "system",
      taskType: "medium",
      ruleCategory: "brain:quality",
      request: {
        system: SYSTEM_PROMPT,
        prompt: [
          `FLUXO: ${input.flow}`,
          `SUBCÉREBRO: ${input.brain}`,
          `OBJETIVO DO USUÁRIO: ${input.objective || "(não informado)"}`,
          input.context ? `CONTEXTO EXTRA:\n${safeString(input.context, 2000)}` : "",
          `\nSAÍDA GERADA A AVALIAR:\n"""${text}"""`,
          `\nAvalie e devolva SOMENTE o JSON.`,
        ].filter(Boolean).join("\n\n"),
        temperature: 0.1,
      },
    });
    const raw = extractJson(res.text);
    const parsed = JSON.parse(raw) as {
      dimensions?: Partial<Record<keyof SemanticDimensions, unknown>>;
      strengths?: unknown; weaknesses?: unknown; recommendations?: unknown;
    };
    const dims: SemanticDimensions = {
      clarity: clamp(parsed.dimensions?.clarity),
      depth: clamp(parsed.dimensions?.depth),
      professionalism: clamp(parsed.dimensions?.professionalism),
      originality: clamp(parsed.dimensions?.originality),
      businessValue: clamp(parsed.dimensions?.businessValue),
      objectiveAlignment: clamp(parsed.dimensions?.objectiveAlignment),
    };
    const semanticScore = clamp(
      Object.values(dims).reduce((a, b) => a + b, 0) / DIM_KEYS.length,
    );
    const asStrArr = (v: unknown): string[] =>
      Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).slice(0, 6) as string[] : [];
    return {
      semanticScore,
      passed: semanticScore >= minScore,
      strengths: asStrArr(parsed.strengths),
      weaknesses: asStrArr(parsed.weaknesses),
      recommendations: asStrArr(parsed.recommendations),
      dimensions: dims,
    };
  } catch (err) {
    console.warn("[quality-brain] IA falhou, usando heurística:", (err as Error).message);
    return heuristicReport(text, input.objective || "");
  }
}

/**
 * Gera diretriz específica de retry a partir dos pontos fracos semânticos.
 * Não usa mensagens genéricas do tipo "melhore a resposta".
 */
export function buildSemanticRetryDirective(report: SemanticReport): string {
  if (!report || (!report.weaknesses.length && !report.recommendations.length)) return "";
  const lines: string[] = ["A geração anterior foi reprovada pelo Quality Brain semântico."];
  const d = report.dimensions;
  const low: string[] = [];
  if (d.depth < 60) low.push("- Adicione regras de negócio, funcionalidades específicas e detalhamento estratégico (profundidade baixa).");
  if (d.businessValue < 60) low.push("- Reestruture como oferta SaaS vendável: público-alvo, dor resolvida, diferenciação.");
  if (d.clarity < 60) low.push("- Reescreva com objetivo claro, sem generalidades e com comunicação profissional.");
  if (d.professionalism < 60) low.push("- Eleve o padrão para SaaS premium; remova linguagem amadora.");
  if (d.originality < 60) low.push("- Evite templates genéricos/repetidos; entregue solução original e específica.");
  if (d.objectiveAlignment < 60) low.push("- Realinhe ao pedido original, respeitando nicho e contexto.");
  if (low.length) lines.push("Pontos a corrigir:", ...low);
  if (report.weaknesses.length) lines.push("Pontos fracos detectados:", ...report.weaknesses.map((w) => `- ${w}`));
  if (report.recommendations.length) lines.push("Recomendações:", ...report.recommendations.map((r) => `- ${r}`));
  return lines.join("\n");
}

export const QualityBrain = { evaluateSemanticQuality, buildSemanticRetryDirective };
