/**
 * NEXORA — Perfis de Qualidade.
 *
 * Centraliza a criticidade de cada fluxo: quando o Quality Brain semântico é
 * obrigatório, notas mínimas e os pesos aplicados no cálculo do finalScore.
 *
 * ─────────────────────────────────────────────────────────────
 * REGRA OFICIAL DE EXECUÇÃO DO QUALITY BRAIN (semântico)
 * ─────────────────────────────────────────────────────────────
 * Prioridade (ordem de decisão em `runWithQualityGate`):
 *
 * 1. `profile.semanticRequired === true`
 *    → Quality Brain OBRIGATÓRIO.
 *    → Sempre executa após o Structural Gate ser aprovado.
 *    → Falha do Brain força retry; nunca aprova o output.
 *
 * 2. `opts.semantic.enabled === true` (override explícito no call-site)
 *    → Permite executar Quality Brain mesmo em perfis que NÃO exigem semântico.
 *    → Útil para amostragem/testes em fluxos `normal`.
 *
 * 3. Perfil `normal` sem override
 *    → NÃO executa Quality Brain (custo controlado).
 *    → Apenas validação estrutural.
 *
 * Perfis:
 * - critical: semântico obrigatório. Outputs que podem contaminar
 *   arquitetura/dados (system-spec, system-blueprint).
 * - high:     semântico obrigatório. Fluxos comerciais críticos
 *   (ai-builder, creatives).
 * - normal:   apenas estrutural por padrão. Chat/assistente/suporte.
 *
 * ─────────────────────────────────────────────────────────────
 * PESOS DO FINAL SCORE
 * ─────────────────────────────────────────────────────────────
 * finalScore = structuralScore * structuralWeight
 *            + semanticScore   * semanticWeight
 *
 * Quando o Quality Brain NÃO executa, finalScore = structuralScore
 * (equivalente a structuralWeight=1, semanticWeight=0).
 */
export const QUALITY_PROFILES = {
    critical: {
        semanticRequired: true,
        minStructuralScore: 85,
        minSemanticScore: 80,
        structuralWeight: 0.6,
        semanticWeight: 0.4,
    },
    high: {
        semanticRequired: true,
        minStructuralScore: 80,
        minSemanticScore: 75,
        structuralWeight: 0.6,
        semanticWeight: 0.4,
    },
    normal: {
        semanticRequired: false,
        minStructuralScore: 70,
        minSemanticScore: 70,
        structuralWeight: 1,
        semanticWeight: 0,
    },
};
/** Mapa fluxo → perfil. Fluxos não listados caem em "normal". */
export const FLOW_PROFILE = {
    "system-spec": "critical", // Restaurado para critical: soberania do Documento Mestre exige auditoria semântica.
    "system-blueprint": "normal",
    "ai-builder": "high",
    creatives: "high",
    assistant: "normal",
    "assistant-chat": "normal",
    chatbot: "normal",
    "chatbot-brain": "normal",
    "agenda-ai": "normal",
    "nx-ai-support": "normal",
    "finance-ai": "normal",
};
export function getQualityProfile(flow, override) {
    const name = override ?? FLOW_PROFILE[flow] ?? "normal";
    return QUALITY_PROFILES[name];
}
export function getProfileName(flow, override) {
    return override ?? FLOW_PROFILE[flow] ?? "normal";
}
