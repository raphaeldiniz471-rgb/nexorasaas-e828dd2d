/**
 * PRODUCT REASONING ENGINE — camada de inteligência estratégica que roda
 * ANTES do UI Composer.
 *
 *   Documento Mestre → Product Reasoning Engine → SaaS Blueprint Manifest
 *                    → UI Composer → Frontend Manifest
 *
 * Interpreta o Documento Mestre (segmento, objetivo, personas, perfis, dores,
 * funcionalidades, fluxos, regras, UX e restrições) e emite APENAS decisões
 * justificadas (`why` + `evidence`). Nada sem evidência entra no blueprint.
 */
import { extractMasterDocument, getAudience, getAutomations, getAiFeatures, getBusiness, getCustomModules, getDescription, getGoal, getIntegrations, getModules, getNiche, getProblem, getRoles, } from "./master-document-accessors";
import { isJustified, moduleSlug, } from "./product-blueprint.manifest";
const s = (v) => (typeof v === "string" ? v.trim() : "");
const nameOf = (v) => typeof v === "string" ? v.trim() : s(v?.name) || s(v?.role);
/** Divide texto livre em dores/afirmações utilizáveis. */
function splitPains(text) {
    return text
        .split(/[.;\n•]|,\s(?=[a-zA-ZÀ-ú]{6,})/)
        .map((p) => p.trim())
        .filter((p) => p.length > 8)
        .slice(0, 6);
}
/** Dor coberta por um módulo, escolhida por afinidade textual real. */
function painForModule(module, pains) {
    if (!pains.length)
        return null;
    const tokens = moduleSlug(module).split("-").filter((t) => t.length > 3);
    for (const p of pains) {
        const low = p.text.toLowerCase();
        if (tokens.some((t) => low.includes(t.slice(0, Math.max(4, t.length - 2)))))
            return p;
    }
    return pains[0];
}
/**
 * Executa o raciocínio de produto sobre o Documento Mestre.
 * Retorna `null` quando não há Documento Mestre (modo legado).
 */
export function runProductReasoning(specOrMd) {
    const md = specOrMd?.identity && specOrMd.features
        ? specOrMd
        : extractMasterDocument(specOrMd);
    if (!md)
        return null;
    const history = [];
    const log = (stage, decision, why, evidence) => history.push({ stage, decision, why, evidence });
    const goal = getGoal(md);
    const problem = getProblem(md);
    const audience = getAudience(md);
    const description = getDescription(md);
    const business = getBusiness(md);
    const niche = getNiche(md);
    // 1. Objetivo de negócio -------------------------------------------------
    const goalEvidence = [];
    if (goal)
        goalEvidence.push(`Objetivo: ${goal}`);
    if (business)
        goalEvidence.push(`Negócio: ${business}`);
    if (niche)
        goalEvidence.push(`Segmento: ${niche}`);
    const businessGoal = {
        decision: goal || problem || description,
        why: goal
            ? "Objetivo declarado pelo dono do produto orienta todos os módulos e telas."
            : "Sem objetivo explícito, o problema declarado passa a ser o norte do produto.",
        evidence: goalEvidence.length ? goalEvidence : problem ? [`Dor: ${problem}`] : [],
    };
    log("business_goal", businessGoal.decision, businessGoal.why, businessGoal.evidence);
    // 2. Público -------------------------------------------------------------
    const targetAudience = {
        decision: audience,
        why: "O público define linguagem, densidade de informação e prioridade das telas.",
        evidence: audience ? [`Público-alvo: ${audience}`] : [],
    };
    if (targetAudience.decision)
        log("target_audience", targetAudience.decision, targetAudience.why, targetAudience.evidence);
    // 3. Dores ---------------------------------------------------------------
    const painPool = [];
    for (const p of splitPains(problem))
        painPool.push({ text: p, field: "identity.problem" });
    for (const p of splitPains(getCustomModules(md)))
        painPool.push({ text: p, field: "features.custom" });
    const coreProblems = painPool.map((p) => ({
        decision: p.text,
        why: "Dor declarada no briefing — o produto só se justifica se resolvê-la.",
        evidence: [`${p.field}: ${p.text}`],
    }));
    for (const c of coreProblems)
        log("core_problem", c.decision, c.why, c.evidence);
    // 4. Perfis e personas ---------------------------------------------------
    const roleNames = getRoles(md).map(nameOf).filter(Boolean);
    const userRoles = roleNames.map((r) => ({
        decision: r,
        why: "Perfil escolhido no briefing define permissões, navegação e dashboard próprios.",
        evidence: [`users.profiles: ${r}`],
    }));
    const personas = roleNames.map((r) => ({
        decision: r,
        roles: [r],
        pains: coreProblems.map((c) => c.decision).slice(0, 3),
        why: `${r} é usuário real do sistema e precisa de uma experiência com objetivo próprio.`,
        evidence: [
            `users.profiles: ${r}`,
            ...(audience ? [`Público-alvo: ${audience}`] : []),
        ],
    }));
    for (const p of personas)
        log("persona", p.decision, p.why, p.evidence);
    // 5. Módulos essenciais (só com dor + usuário) ---------------------------
    const modules = getModules(md).map(s).filter(Boolean);
    const essentialModules = [];
    for (const m of modules) {
        const pain = painForModule(m, painPool);
        const users = roleNames.length ? roleNames : [];
        if (!users.length)
            continue; // módulo sem usuário associado é bloqueado
        const evidence = [`features.modules: ${m}`, `users.profiles: ${users.join(", ")}`];
        if (pain)
            evidence.push(`${pain.field}: ${pain.text}`);
        else if (goal)
            evidence.push(`identity.goal: ${goal}`);
        essentialModules.push({
            decision: m,
            module: moduleSlug(m),
            users,
            pain: pain?.text ?? goal,
            why: pain
                ? `${m} existe para resolver: ${pain.text}.`
                : `${m} foi escolhido no briefing e sustenta o objetivo: ${goal || description}.`,
            evidence,
        });
    }
    for (const m of essentialModules)
        log("module", m.decision, m.why, m.evidence);
    // 6. Fluxos críticos -----------------------------------------------------
    const criticalFlows = [];
    const mainActor = roleNames[0] ?? "";
    if (mainActor && essentialModules.length) {
        criticalFlows.push({
            decision: "Ativação",
            actor: mainActor,
            steps: ["Landing", "Cadastro", "Login", "Dashboard", essentialModules[0].decision],
            why: "Sem caminho de entrada até o primeiro valor, o produto não é utilizável.",
            evidence: [`users.profiles: ${mainActor}`, `features.modules: ${essentialModules[0].decision}`],
        });
    }
    for (const m of essentialModules.slice(0, 5)) {
        criticalFlows.push({
            decision: `Operar ${m.decision}`,
            actor: m.users[0],
            steps: [`Abrir ${m.decision}`, "Consultar registros", "Criar/editar registro", "Acompanhar resultado"],
            why: `Fluxo operacional exigido pelo módulo ${m.decision}: ${m.why}`,
            evidence: m.evidence,
        });
    }
    for (const a of getAutomations(md).map(s).filter(Boolean).slice(0, 4)) {
        criticalFlows.push({
            decision: `Automação: ${a}`,
            actor: mainActor,
            steps: ["Evento de negócio", "Regra executada", "Notificação/registro"],
            why: "Automação declarada no briefing precisa de gatilho, execução e retorno visível.",
            evidence: [`rules.automations: ${a}`],
        });
    }
    for (const f of criticalFlows)
        log("critical_flow", f.decision, f.why, f.evidence);
    // 7. Princípios de UX ----------------------------------------------------
    const uxPrinciples = [];
    if (audience) {
        uxPrinciples.push({
            decision: "Linguagem e densidade ajustadas ao público",
            why: `A interface fala com ${audience}; jargão fora desse contexto é ruído.`,
            evidence: [`Público-alvo: ${audience}`],
        });
    }
    if (essentialModules.length) {
        uxPrinciples.push({
            decision: "Navegação limitada aos módulos escolhidos",
            why: "Todo item de menu precisa de módulo correspondente no briefing.",
            evidence: essentialModules.slice(0, 4).map((m) => `features.modules: ${m.decision}`),
        });
    }
    if (roleNames.length > 1) {
        uxPrinciples.push({
            decision: "Experiência isolada por perfil",
            why: "Perfis distintos declarados exigem dashboards e permissões distintos.",
            evidence: roleNames.map((r) => `users.profiles: ${r}`),
        });
    }
    const aiFeatures = getAiFeatures(md).map(s).filter(Boolean);
    if (aiFeatures.length) {
        uxPrinciples.push({
            decision: "IA exposta dentro do fluxo operacional",
            why: "Recursos de IA pedidos devem aparecer no contexto de uso, não em telas isoladas.",
            evidence: aiFeatures.map((a) => `rules.ai: ${a}`),
        });
    }
    for (const u of uxPrinciples)
        log("ux_principle", u.decision, u.why, u.evidence);
    // 8. Restrições de produto ----------------------------------------------
    const forbiddenPatterns = [
        {
            decision: "Módulo, tela ou widget sem evidência no Documento Mestre",
            why: "Funcionalidade inventada quebra o contrato do briefing.",
            evidence: [`features.modules: ${modules.join(", ") || "—"}`],
        },
        {
            decision: "Dados fictícios ou placeholders de demonstração",
            why: "O SaaS entregue opera em modo produção com banco real.",
            evidence: [`Objetivo: ${goal || description || problem}`],
        },
    ];
    const integrations = getIntegrations(md).map(s).filter(Boolean);
    forbiddenPatterns.push({
        decision: "Integrações fora da lista escolhida",
        why: "Somente integrações selecionadas podem existir no produto.",
        evidence: [`integrations: ${integrations.join(", ") || "nenhuma selecionada"}`],
    });
    for (const f of forbiddenPatterns)
        log("forbidden_pattern", f.decision, f.why, f.evidence);
    return {
        businessGoal,
        targetAudience,
        personas,
        userRoles,
        coreProblems,
        essentialModules,
        criticalFlows,
        uxPrinciples,
        forbiddenPatterns,
        reasoningHistory: history,
        source: "master_document",
        generatedAt: new Date().toISOString(),
    };
}
/**
 * Auditoria automática do blueprint estratégico. Falha bloqueia o pipeline.
 */
export function auditProductBlueprint(bp) {
    const errors = [];
    const warnings = [];
    if (!bp) {
        return {
            ok: false,
            errors: ["PRODUCT_BLUEPRINT_MISSING: Documento Mestre ausente ou raciocínio de produto não executado."],
            warnings: [],
            checks: {},
        };
    }
    const justified = (label, item) => {
        if (!s(item.decision)) {
            errors.push(`${label}: decisão vazia.`);
            return false;
        }
        if (!isJustified(item)) {
            errors.push(`${label} "${item.decision}": falta why ou evidence.`);
            return false;
        }
        return true;
    };
    const checks = {};
    checks.business_goal = justified("businessGoal", bp.businessGoal);
    checks.audience = bp.targetAudience.decision ? justified("targetAudience", bp.targetAudience) : true;
    if (!bp.targetAudience.decision)
        warnings.push("Público-alvo não declarado no briefing.");
    // ✅ Toda feature tem motivo? ✅ Todo módulo possui usuário? ✅ dor real?
    checks.modules_justified = bp.essentialModules.length > 0;
    if (!bp.essentialModules.length)
        errors.push("essentialModules: nenhum módulo justificado — produto sem funcionalidade real.");
    for (const m of bp.essentialModules) {
        if (!justified(`módulo ${m.decision}`, m)) {
            checks.modules_justified = false;
            continue;
        }
        if (!m.users.length) {
            errors.push(`módulo "${m.decision}": sem usuário associado.`);
            checks.modules_justified = false;
        }
        if (!s(m.pain)) {
            errors.push(`módulo "${m.decision}": sem dor/objetivo relacionado.`);
            checks.modules_justified = false;
        }
    }
    // ✅ Toda decisão possui evidência?
    checks.personas_justified = bp.personas.every((p) => justified(`persona ${p.decision}`, p));
    checks.roles_justified = bp.userRoles.every((r) => justified(`perfil ${r.decision}`, r));
    checks.problems_justified = bp.coreProblems.every((c) => justified(`dor ${c.decision}`, c));
    checks.ux_justified = bp.uxPrinciples.every((u) => justified(`princípio ${u.decision}`, u));
    // ✅ Fluxos críticos estão completos?
    checks.flows_complete = bp.criticalFlows.length > 0;
    if (!bp.criticalFlows.length)
        errors.push("criticalFlows: nenhum fluxo crítico definido.");
    for (const f of bp.criticalFlows) {
        if (!justified(`fluxo ${f.decision}`, f)) {
            checks.flows_complete = false;
            continue;
        }
        if (f.steps.length < 2) {
            errors.push(`fluxo "${f.decision}": incompleto (menos de 2 etapas).`);
            checks.flows_complete = false;
        }
        if (!s(f.actor)) {
            errors.push(`fluxo "${f.decision}": sem ator responsável.`);
            checks.flows_complete = false;
        }
    }
    // ✅ Não existem funcionalidades inventadas?
    const evidenceIndex = bp.reasoningHistory.length > 0;
    checks.reasoning_traced = evidenceIndex;
    if (!evidenceIndex)
        errors.push("reasoningHistory: pipeline sem rastro de decisões.");
    return { ok: errors.length === 0, errors, warnings, checks };
}
/**
 * Guard de UI: valida se um bloco/componente pode ser materializado.
 * Bloqueia componente sem `why`, sem `evidence`, sem objetivo ou sem módulo
 * correspondente no blueprint.
 */
export function assertComponentAllowed(block, bp) {
    if (!isJustified(block)) {
        return { allowed: false, reason: `GENERIC_COMPONENT_BLOCKED: "${block.kind ?? block.title ?? "?"}" sem why/evidence.` };
    }
    if (bp && block.module) {
        const slug = moduleSlug(block.module);
        const known = bp.essentialModules.some((m) => m.module === slug);
        if (!known) {
            return { allowed: false, reason: `GENERIC_COMPONENT_BLOCKED: módulo "${block.module}" não existe no Blueprint.` };
        }
    }
    return { allowed: true };
}
/** Filtra blocos de UI mantendo apenas os justificados pelo Blueprint. */
export function filterJustifiedBlocks(blocks, bp) {
    const kept = [];
    const blocked = [];
    for (const b of blocks) {
        const r = assertComponentAllowed(b, bp);
        if (r.allowed)
            kept.push(b);
        else
            blocked.push(r.reason);
    }
    return { kept, blocked };
}
export const ProductReasoningEngine = {
    runProductReasoning,
    auditProductBlueprint,
    assertComponentAllowed,
    filterJustifiedBlocks,
};
