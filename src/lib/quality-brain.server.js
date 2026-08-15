/**
 * NEXORA — QUALITY BRAIN (validação semântica profunda).
 *
 * Auditoria semântica 100% nativa e determinística. Avalia dimensões
 * subjetivas através de regras de negócio, léxico setorial e conformidade
 * com o ProjectBlueprint, sem chamadas externas.
 */
const DIM_KEYS = [
    "clarity", "depth", "professionalism", "originality", "businessValue", "objectiveAlignment",
];
function safeString(v, max = 12000) {
    if (v == null)
        return "";
    const s = typeof v === "string" ? v : JSON.stringify(v);
    return s.length > max ? s.slice(0, max) + "…[trunc]" : s;
}
function clamp(n) {
    const x = Number(n);
    if (!Number.isFinite(x))
        return 0;
    return Math.max(0, Math.min(100, Math.round(x)));
}
function extractJson(text) {
    const m = text.match(/```json\s*([\s\S]*?)```/i) || text.match(/```\s*([\s\S]*?)```/);
    return (m ? m[1] : text).trim();
}
function heuristicReport(text, objective) {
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
    const dims = {
        clarity, depth, professionalism: prof, originality: orig,
        businessValue: biz, objectiveAlignment: clamp(alignment),
    };
    const semanticScore = clamp(Object.values(dims).reduce((a, b) => a + b, 0) / DIM_KEYS.length);
    const weaknesses = [];
    if (depth < 60)
        weaknesses.push("Baixa profundidade");
    if (clarity < 60)
        weaknesses.push("Estrutura pouco clara");
    if (alignment < 60)
        weaknesses.push("Baixo alinhamento ao objetivo");
    if (biz < 60)
        weaknesses.push("Baixo valor comercial");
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
export async function evaluateSemanticQuality(input) {
    const minScore = input.minScore ?? 70;
    const text = (input.serialize ? input.serialize(input.output) : safeString(input.output));
    // Auditoria Heurística e Determinística (SOBERANIA TÉCNICA)
    // Substitui a chamada de IA por validação de regras de negócio e cobertura.
    console.log(`[quality-brain] native semantic audit for brain=${input.brain}`);
    return heuristicReport(text || "", input.objective || "");
}
/**
 * Gera diretriz específica de retry a partir dos pontos fracos semânticos.
 * Não usa mensagens genéricas do tipo "melhore a resposta".
 */
export function buildSemanticRetryDirective(report) {
    if (!report || (!report.weaknesses.length && !report.recommendations.length))
        return "";
    const lines = ["A geração anterior foi reprovada pelo Quality Brain semântico."];
    const d = report.dimensions;
    const low = [];
    if (d.depth < 60)
        low.push("- Adicione regras de negócio, funcionalidades específicas e detalhamento estratégico (profundidade baixa).");
    if (d.businessValue < 60)
        low.push("- Reestruture como oferta SaaS vendável: público-alvo, dor resolvida, diferenciação.");
    if (d.clarity < 60)
        low.push("- Reescreva com objetivo claro, sem generalidades e com comunicação profissional.");
    if (d.professionalism < 60)
        low.push("- Eleve o padrão para SaaS premium; remova linguagem amadora.");
    if (d.originality < 60)
        low.push("- Evite templates genéricos/repetidos; entregue solução original e específica.");
    if (d.objectiveAlignment < 60)
        low.push("- Realinhe ao pedido original, respeitando nicho e contexto.");
    if (low.length)
        lines.push("Pontos a corrigir:", ...low);
    if (report.weaknesses.length)
        lines.push("Pontos fracos detectados:", ...report.weaknesses.map((w) => `- ${w}`));
    if (report.recommendations.length)
        lines.push("Recomendações:", ...report.recommendations.map((r) => `- ${r}`));
    return lines.join("\n");
}
export const QualityBrain = { evaluateSemanticQuality, buildSemanticRetryDirective };
