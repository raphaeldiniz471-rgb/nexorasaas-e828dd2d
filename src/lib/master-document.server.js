import { SYSTEM_CATEGORIES } from "./system-spec.functions";
import { generateContextualSiteMap } from "./site-map-intelligence.server";
/**
 * NEXORA — Documento Mestre do Projeto (Project Blueprint) — server-only.
 *
 * Fonte oficial da verdade para todos os cérebros da Nexora. Persistido em
 * `public.project_master_documents` + histórico em
 * `public.project_master_document_history`.
 *
 * Nenhum cérebro deve reparsear o prompt cru: a entrada canônica é o
 * MasterDocument carregado por projectId. Durante geração o documento é
 * travado (status='generating') e nenhuma alteração é aceita.
 */
import { createHash } from "crypto";
import { canonicalJsonStringify } from "./canonical-json";
// ---------------------------------------------------------------------------
// Build (Answers → MasterDocument)
// ---------------------------------------------------------------------------
const s = (v) => (typeof v === "string" ? v.trim() : "") || null;
const arr = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()) : []);
function inferNiche(a) {
    const raw = [a.systemType, a.systemTypeCustom, a.audience, a.description, a.goal, a.problem].filter(Boolean).join(" ").toLowerCase();
    // Guard para Application
    if (raw.includes("aplicativo") && !raw.includes("saas"))
        return "application";
    const map = {
        academia: ["academia", "fitness", "personal", "musculação"],
        clinica: ["clinica", "clínica", "consultório", "paciente", "odonto", "médic"],
        restaurante: ["restaurante", "cardápio", "cardapio", "garçom"],
        hotel: ["hotel", "pousada", "hóspede"],
        mercado: ["mercado", "supermercado", "pdv"],
        escola: ["escola", "faculdade", "curso", "aluno"],
        pet: ["pet", "veterin"],
        ecommerce: ["ecommerce", "e-commerce", "loja online", "carrinho"],
        imobiliaria: ["imóvel", "imovel", "imobiliária"],
        advocacia: ["advocacia", "advogad", "processo judicial"],
        salao: ["salão", "salao", "barbearia", "estética"],
    };
    for (const [k, terms] of Object.entries(map)) {
        if (terms.some((t) => raw.includes(t)))
            return k;
    }
    return s(a.systemType) ?? s(a.systemTypeCustom);
}
export function buildMasterDocumentFromAnswers(a) {
    const roles = arr(a.roles);
    const dashboards = arr(a.dashboards).map((d) => ({ name: d, kpis: arr(a.dashboardKpis?.[d]) }));
    const permissions = {};
    for (const r of roles)
        permissions[r] = arr(a.rolePerms?.[r]);
    const authByRole = {};
    for (const r of roles) {
        const cfg = a.roleAuthConfigs?.[r] ?? {};
        authByRole[r] = {
            method: s(cfg.method),
            email: s(cfg.email),
            aiPassword: !!cfg.aiPassword,
            changeOnFirst: cfg.changeOnFirst ?? null,
            recovery: cfg.recovery ?? null,
            twofa: cfg.twofa ?? null,
        };
    }
    const integrations = arr(a.integrations).map((svc) => {
        const cfg = a.integrationConfigs?.[svc] ?? {};
        return {
            service: svc,
            mode: cfg.mode === "now" || cfg.mode === "later" ? cfg.mode : "unset",
            fields: Object.fromEntries(Object.entries(cfg.fields ?? {}).filter(([, v]) => typeof v === "string" && v.trim())),
        };
    });
    const sourcePrompt = s(a.sourcePrompt) || "";
    const typeVal = s(a.systemType === "Outro" ? a.systemTypeCustom : a.systemType) || "";
    // NEXORA V37 — Multi-page Intent Logic & Architecture Invariant
    const lp = sourcePrompt.toLowerCase();
    // WEBSITE ARCHITECTURE INVARIANT (Regra 1 & 2)
    const isExplicitSinglePage = lp.includes("uma única página") ||
        lp.includes("single page") ||
        lp.includes("one page") ||
        lp.includes("página única") ||
        lp.includes("página de vendas") ||
        lp.includes("landing de campanha");
    const isWebsiteIntent = lp.includes("site completo") ||
        lp.includes("site profissional") ||
        lp.includes("site institucional") ||
        (lp.includes("site") && !lp.includes("landing"));
    const isLandingIntent = lp.includes("landing page") || isExplicitSinglePage;
    let projectType = "saas";
    if (isWebsiteIntent && !isExplicitSinglePage)
        projectType = "website";
    else if (isLandingIntent)
        projectType = "landing_page";
    else if (lp.includes("saas") || lp.includes("plataforma") || lp.includes("gestão"))
        projectType = "saas";
    // WEBSITE ≠ LANDING PAGE (Regra 1 Absolute)
    const siteArchitecture = (projectType === "website") ? "multi_page" : "single_page";
    // SITE MAP CONTEXTUAL (Regra 5, 6 & NEXORA V37_FINAL Contextual Architecture)
    // O siteMap não é mais uma lista fixa, mas derivado do DNA do negócio.
    const siteMap = (projectType === "website") ? generateContextualSiteMap({
        niche: inferNiche(a) || "landing",
        sourcePrompt: lp,
        businessName: s(a.name) || ""
    }) : null;
    const doc = {
        identity: {
            name: s(a.name),
            slogan: a.sloganMode === "existing" ? s(a.slogan) : a.sloganMode === "ai" ? "IA_GERA" : null,
            type: (() => {
                const v = typeVal.toLowerCase().trim();
                if (v.includes("institucional") || v.includes("landing") || v.includes("web"))
                    return "web";
                if (v.includes("ecommerce") || v.includes("loja") || v.includes("venda"))
                    return "ecommerce";
                if (v.includes("saas") || v.includes("plataforma"))
                    return "saas";
                if (v.includes("dashboard") || v.includes("painel"))
                    return "dashboard";
                if (v.includes("marketplace"))
                    return "marketplace";
                if (v.includes("interno") || v.includes("internal"))
                    return "internal";
                return SYSTEM_CATEGORIES.includes(v) ? v : "saas";
            })(),
            projectType,
            siteArchitecture,
            siteMap,
            niche: inferNiche(a),
            goal: s(a.goal),
            problem: s(a.problem),
            audience: s(a.audience),
            description: s(a.description),
            languages: arr(a.languages),
            countries: arr(a.countries),
            business: s(a.business),
            aiPersona: a.aiIdentity ?? null,
            positioning: a.positioning || null,
            sophistication: a.sophistication || null,
            mainOffer: a.mainOffer || null,
            differentiators: arr(a.differentiators),
            valueProposition: a.valueProposition || null,
            customerPains: arr(a.customerPains),
            customerDesires: arr(a.customerDesires),
            objections: arr(a.objections),
            awarenessStage: a.awarenessStage || null,
        },
        branding: {
            brandName: s(a.name),
            personality: arr(a.personality),
            tone: s(a.tone),
            styles: arr(a.designStyles),
            palette: s(a.palette),
            typography: s(a.typography),
            extras: arr(a.designExtras),
        },
        landing: {
            enabled: a.hasLanding === true,
            pages: a.hasLanding === true ? arr(a.landingPages) : [],
            elements: a.hasLanding === true ? arr(a.landingExtras) : [],
            requirements: {
                accessibility: arr(a.accessibilityReqs),
                responsiveness: arr(a.responsivenessReqs),
                conversion: arr(a.conversionReqs),
            },
        },
        dashboards,
        users: {
            profiles: roles,
            permissions,
            logins: arr(a.logins),
            loginFeatures: arr(a.loginFeatures),
            authByRole,
        },
        database: { features: arr(a.dbFeatures) },
        integrations,
        features: { modules: arr(a.modules), custom: s(a.customModules) },
        rules: { automations: arr(a.automations), ai: arr(a.aiFeatures) },
        meta: { createdBy: "wizard", sourceVersion: 1, sourcePrompt: s(a.sourcePrompt) },
    };
    return doc;
}
// ---------------------------------------------------------------------------
// Auditoria
// ---------------------------------------------------------------------------
export function auditMasterDocument(doc) {
    const issues = [];
    const err = (path, message) => issues.push({ severity: "error", path, message });
    const warn = (path, message) => issues.push({ severity: "warn", path, message });
    // NEXORA V37 — WEBSITE ARCHITECTURE INVARIANT & QUALITY GATE (Regra 8)
    if (doc.identity.projectType === "website") {
        if (doc.identity.siteArchitecture === "single_page") {
            err("identity.siteArchitecture", "WEBSITE_SINGLE_PAGE_BLOCKED: Websites não podem ser materializados como single_page.");
        }
        if (!doc.identity.siteMap || doc.identity.siteMap.pages.length < 2) {
            err("identity.siteMap", "INVALID_WEBSITE_ARCHITECTURE: Websites exigem uma arquitetura multi-página contextual válida (min 2 páginas).");
        }
    }
    // SOBERANIA DO PROMPT — ORIGINAL_USER_PROMPT é artefato obrigatório.
    if (!doc.meta?.sourcePrompt)
        err("meta.sourcePrompt", "ORIGINAL_USER_PROMPT ausente: o prompt integral do usuário é obrigatório.");
    if (!doc.identity.name)
        err("identity.name", "Nome do projeto é obrigatório.");
    if (!doc.identity.type && !doc.identity.niche)
        err("identity.type", "Tipo/nicho do sistema é obrigatório.");
    if (!doc.identity.goal)
        warn("identity.goal", "Objetivo do projeto ausente.");
    if (!doc.identity.audience)
        warn("identity.audience", "Público-alvo ausente.");
    if (!doc.features.modules.length && !doc.features.custom) {
        err("features.modules", "Selecione ao menos uma funcionalidade.");
    }
    if (!doc.users.profiles.length) {
        err("users.profiles", "Defina ao menos um perfil de usuário.");
    }
    for (const role of doc.users.profiles) {
        const perms = doc.users.permissions[role];
        if (!perms || perms.length === 0)
            warn(`users.permissions.${role}`, `Perfil "${role}" sem permissões.`);
        const auth = doc.users.authByRole[role];
        if (!auth?.method)
            err(`users.authByRole.${role}.method`, `Perfil "${role}" sem método de acesso.`);
    }
    if (!doc.dashboards.length)
        warn("dashboards", "Nenhum dashboard configurado.");
    // Contradições
    if (doc.landing.enabled === false && (doc.landing.pages.length || doc.landing.elements.length)) {
        err("landing", "Landing marcada como não criar, mas há páginas/elementos configurados.");
    }
    // Integrações pendentes de config
    for (const it of doc.integrations) {
        if (it.mode === "now" && Object.keys(it.fields).length === 0) {
            warn(`integrations.${it.service}`, `Integração "${it.service}" marcada para configurar agora mas sem campos preenchidos.`);
        }
    }
    // Parser Universal: campos do Wizard sem regra bloqueiam a geração
    if (doc.parserAudit?.blocking) {
        err("parserAudit", `Parser Universal incompleto: campos sem regra → ${doc.parserAudit.missingRules.join(", ")}`);
    }
    if (doc.parserAudit && doc.parserAudit.coveragePct < 100 && doc.parserAudit.missingRules.length > 0) {
        err("parserAudit.coverage", `Cobertura do Parser: ${doc.parserAudit.coveragePct}% (esperado 100%).`);
    }
    const hasError = issues.some((i) => i.severity === "error");
    return { valid: !hasError, issues };
}
// ---------------------------------------------------------------------------
// Checksum
// ---------------------------------------------------------------------------
export function computeChecksum(doc) {
    // Serialização canônica (chaves ordenadas) — imune à reordenação do JSONB.
    return createHash("sha256").update(canonicalJsonStringify(doc)).digest("hex");
}
export async function persistMasterDocument(admin, input) {
    // S10 — B6.1 Authority: Anexa metadados de versão diretamente no objeto do documento
    // para garantir que a versão viaje com a Spec no pipeline (unidirecional).
    // Executa o Parser Universal se presente (Fase 10)
    try {
        const parser = await import("./master-document-parser.server");
        const { data: proj } = await admin.from("ai_builder_projects").select("source_prompt").eq("id", input.projectId).maybeSingle();
        const answers = {
            sourcePrompt: proj?.source_prompt || (input.document.meta?.sourcePrompt ?? undefined),
            name: input.document.identity.name ?? undefined,
            systemType: input.document.identity.type ?? undefined,
            // ... preencher o resto se necessário para o parser
        };
        const parsed = parser.parseWizardAnswers(answers);
        input.document.structuredFields = parsed.fields;
        input.document.parserAudit = parsed.audit;
    }
    catch (e) {
        console.warn("[MD] Parser failed in persist", e);
    }
    const audit = auditMasterDocument(input.document);
    const checksum = computeChecksum(input.document);
    const status = audit.valid ? "draft" : "invalid";
    const existing = (await admin
        .from("project_master_documents")
        .select("id, version, status")
        .eq("project_id", input.projectId)
        .maybeSingle());
    if (existing.data) {
        if (existing.data.status === "generating") {
            throw new Error("MASTER_LOCKED");
        }
        const nextVersion = (existing.data.version ?? 1) + 1;
        input.document.version = nextVersion; // S10: Injeção de versão no artefato
        input.document.checksum = checksum;
        const { error } = await admin
            .from("project_master_documents")
            .update({
            version: nextVersion,
            status,
            document: input.document,
            checksum,
            audit: audit,
        })
            .eq("id", existing.data.id);
        if (error)
            throw error;
        await admin.from("project_master_document_history").insert({
            master_id: existing.data.id,
            project_id: input.projectId,
            user_id: input.userId,
            version: nextVersion,
            document: input.document,
            diff: {},
            changed_by: input.userId,
        });
        await invalidateRuntimeCacheSafe(input.projectId);
        return { id: existing.data.id, version: nextVersion, audit, checksum };
    }
    // insert
    input.document.version = 1;
    input.document.checksum = checksum;
    const insertRes = (await admin.from("project_master_documents").insert({
        project_id: input.projectId,
        user_id: input.userId,
        version: 1,
        status,
        document: input.document,
        checksum,
        audit: audit,
    }).select().single());
    if (insertRes.error || !insertRes.data)
        throw insertRes.error ?? new Error("MASTER_INSERT_FAILED");
    await admin.from("project_master_document_history").insert({
        master_id: insertRes.data.id,
        project_id: input.projectId,
        user_id: input.userId,
        version: 1,
        document: input.document,
        diff: { initial: true },
        changed_by: input.userId,
    });
    await invalidateRuntimeCacheSafe(input.projectId);
    return { id: insertRes.data.id, version: 1, audit, checksum };
}
/**
 * Reconstroi o Documento Mestre para projetos que ainda não possuem.
 * Prioridade: Prompt Original (Soberania) > Categoria > Nome.
 */
export async function provisionDefaultMasterDocument(admin, projectId, userId) {
    const { data: row } = (await admin
        .from("ai_builder_projects")
        .select("name, category, source_prompt, description")
        .eq("id", projectId)
        .maybeSingle());
    const proj = row ?? { name: "Novo projeto", category: null, source_prompt: null, description: null };
    const prompt = proj.source_prompt || proj.description || proj.name || "Novo projeto";
    // Reutiliza a inteligência de auto-preenchimento para garantir consistência.
    const { buildSiteMasterAnswers } = await import("./site-auto-master.server");
    const answers = buildSiteMasterAnswers(prompt);
    // Ajusta nome e categoria se já conhecidos no projeto
    if (proj.name && proj.name !== "Novo projeto" && proj.name !== "Novo site") {
        answers.name = proj.name;
    }
    if (proj.category)
        answers.systemType = proj.category;
    const document = buildMasterDocumentFromAnswers(answers);
    const res = await persistMasterDocument(admin, { projectId, userId, document });
    console.log(`[master-document] Auto-provisioned MD for project=${projectId} (version=${res.version})`);
    return { id: res.id, version: res.version, document };
}
// B6.1 — Runtime Cache Invalidation Authority.
// Toda persistência de MasterDocument (nova versão ou primeira gravação)
// invalida imediatamente o Business Runtime cacheado do projeto. Nunca
// depender do TTL: regeneração/atualização estrutural exige runtime fresco.
async function invalidateRuntimeCacheSafe(projectId) {
    try {
        const { invalidateBusinessRuntimeCache } = await import("./business-runtime-factory.server");
        await invalidateBusinessRuntimeCache(projectId, projectId);
    }
    catch (e) {
        console.warn("[master-document] invalidateBusinessRuntimeCache falhou:", e.message);
    }
}
export async function loadMasterDocument(admin, projectId) {
    const { data } = (await admin
        .from("project_master_documents")
        .select("id, version, status, document, checksum")
        .eq("project_id", projectId)
        .maybeSingle());
    return data ?? null;
}
export async function requireReadyMasterDocument(admin, projectId, autoProvision) {
    const row = await loadMasterDocument(admin, projectId);
    if (!row) {
        if (autoProvision) {
            // REGRA Nexora P5: Bloqueia Auto-Provisioning para SaaS se a entrevista não foi concluída.
            const { data: proj } = await admin.from("ai_builder_projects").select("category, source_prompt").eq("id", projectId).maybeSingle();
            const isSaas = proj?.category === "saas" || (proj?.source_prompt && (await import("./project-intent-classifier")).classifyProjectIntent(proj.source_prompt) === "saas");
            if (isSaas) {
                throw new Error("SaaS detectado: O Wizard de descoberta deve ser concluído antes da materialização.");
            }
            return provisionDefaultMasterDocument(admin, projectId, autoProvision.userId);
        }
        throw new Error("MASTER_DOCUMENT_MISSING");
    }
    if (row.status === "invalid")
        throw new Error("MASTER_DOCUMENT_INVALID");
    // Verifica integridade (checksum canônico)
    const check = computeChecksum(row.document);
    if (check !== row.checksum) {
        // Compatibilidade: linhas gravadas com o algoritmo legado (JSON.stringify).
        const legacy = createHash("sha256").update(JSON.stringify(row.document)).digest("hex");
        if (legacy !== row.checksum) {
            // Linhas antigas gravadas antes do serializador canônico têm checksum
            // dependente da ordem original das chaves, que o JSONB descartou — é
            // irrecuperável e NÃO indica corrupção. Só bloqueia se o conteúdo em si
            // for estruturalmente inválido.
            let structurallyValid = false;
            try {
                structurallyValid = auditMasterDocument(row.document).valid;
            }
            catch {
                structurallyValid = false;
            }
            if (!structurallyValid)
                throw new Error("MASTER_DOCUMENT_CORRUPTED");
            console.warn(`[master-document] checksum legado irrecuperável (project=${projectId}) — recalculado canonicamente.`);
        }
        await admin.from("project_master_documents").update({ checksum: check }).eq("id", row.id);
    }
    return { id: row.id, version: row.version, document: row.document };
}
export async function lockMasterDocument(admin, projectId) {
    const { error } = await admin
        .from("project_master_documents")
        .update({ status: "generating", locked_at: new Date().toISOString() })
        .eq("project_id", projectId);
    if (error)
        throw error;
}
export async function unlockMasterDocument(admin, projectId, status = "ready") {
    const { error } = await admin
        .from("project_master_documents")
        .update({ status, locked_at: null })
        .eq("project_id", projectId);
    if (error)
        throw error;
}
