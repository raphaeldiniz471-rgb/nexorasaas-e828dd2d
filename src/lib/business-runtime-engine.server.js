export class MissingRuntimeTenantContextError extends Error {
    code = "MISSING_RUNTIME_TENANT_CONTEXT";
    constructor(reason) {
        super(`MISSING_RUNTIME_TENANT_CONTEXT: ${reason}`);
    }
}
/** C1.3 — Runtime nunca executa sem identidade declarada do ator. */
export class MissingRuntimeActorContextError extends Error {
    code = "RUNTIME_ACTOR_CONTEXT_MISSING";
    constructor(reason) {
        super(`RUNTIME_ACTOR_CONTEXT_MISSING: ${reason}`);
    }
}
export function assertRuntimeActorContext(ctx) {
    if (!ctx)
        throw new MissingRuntimeActorContextError("context ausente");
    if (!ctx.actorType)
        throw new MissingRuntimeActorContextError("actorType ausente");
    if (!ctx.actorId)
        throw new MissingRuntimeActorContextError("actorId ausente");
}
export function assertRuntimeTenantContext(ctx) {
    if (!ctx)
        throw new MissingRuntimeTenantContextError("context ausente");
    if (!ctx.projectId)
        throw new MissingRuntimeTenantContextError("projectId ausente");
    const tenant = ctx.tenantId ?? ctx.organizationId;
    if (!tenant)
        throw new MissingRuntimeTenantContextError("tenantId/organizationId ausente");
    if (!ctx.userId)
        throw new MissingRuntimeTenantContextError("userId ausente");
    assertRuntimeActorContext(ctx);
}
/** Avalia o mapa de permissões do ator (fonte: organization_members.permissions). */
export function evaluatePermissionMap(permissions, moduleId, action) {
    if (!permissions)
        return { allowed: true };
    if (Array.isArray(permissions)) {
        if (permissions.includes("*"))
            return { allowed: true };
        if (!moduleId)
            return { allowed: true };
        return permissions.some((p) => p === moduleId || p === `${moduleId}:${action}`)
            ? { allowed: true }
            : { allowed: false, reason: `permission_denied: ${moduleId}:${action}` };
    }
    // C3 — mapa de capacidades plano (create/read/update/delete/approve/
    // manage_users/financial_access) vindo de saas_roles.permissions.
    const flat = permissions;
    const isFlat = Object.values(flat).some((v) => typeof v === "boolean");
    if (isFlat) {
        const cap = action === "read" || action === "list" || action === "view"
            ? "read"
            : action === "delete"
                ? "delete"
                : action === "approve"
                    ? "approve"
                    : action === "create"
                        ? "create"
                        : action === "manage_users" || action === "financial_access"
                            ? action
                            : "update";
        if (flat["*"] === true)
            return { allowed: true };
        if (moduleId && /financ|billing|pagamento|faturamento/i.test(moduleId) && flat.financial_access !== true) {
            return { allowed: false, reason: `permission_denied: ${moduleId}:financial_access` };
        }
        return flat[cap] === true
            ? { allowed: true }
            : { allowed: false, reason: `permission_denied: ${moduleId ?? "*"}:${cap}` };
    }
    if (!moduleId)
        return { allowed: true };
    const entry = permissions[moduleId] ?? permissions[moduleId.toLowerCase()];
    if (!entry)
        return { allowed: false, reason: `permission_denied: ${moduleId}` };
    const write = action !== "read" && action !== "list" && action !== "view";
    const ok = write ? entry.write === true || entry.delete === true : entry.read === true;
    return ok ? { allowed: true } : { allowed: false, reason: `permission_denied: ${moduleId}:${action}` };
}
export class EmptyRuntimeForbidden extends Error {
    code = "EMPTY_RUNTIME_FORBIDDEN";
    constructor(reason) {
        super(`EMPTY_RUNTIME_FORBIDDEN: ${reason}`);
    }
}
// ─────────────────────────────────────────────────────────────────────────
// Fábrica
// ─────────────────────────────────────────────────────────────────────────
export function createBusinessRuntime(spec) {
    const exec = spec.executableRules;
    const projection = spec.businessRules;
    const rules = exec?.rules ?? [];
    const isLegacy = spec.__legacy === true;
    if (rules.length === 0 && !isLegacy) {
        throw new EmptyRuntimeForbidden("spec sem executableRules e projeto não marcado como legacy");
    }
    const signature = exec?.signature ??
        projection?.__executionSignature ??
        (isLegacy ? "runtime:legacy" : "runtime:empty");
    const byModule = new Map();
    for (const r of rules) {
        const arr = byModule.get(r.sourceModule) ?? [];
        arr.push(r);
        byModule.set(r.sourceModule, arr);
    }
    const traceIdx = projection?.__traceIndex ?? new Map();
    const runtimeId = `rt_${signature}`;
    const executionSignature = exec?.signature ?? signature;
    const nowIso = () => new Date().toISOString();
    let sfxCounter = 0;
    let evtCounter = 0;
    let autoCounter = 0;
    const traceOf = (r, decision, executionResult) => ({
        executionId: r.executionId,
        runtimeId,
        ruleId: r.id,
        sourceExecutableRule: r.id,
        sourceBusinessRule: r.sourceBusinessRule,
        sourceModule: r.sourceModule,
        sourceFeature: r.sourceFeature,
        sourceEvent: r.sourceEvent ?? r.event,
        origin: r.origin,
        justification: r.justification,
        projectionSignature: signature,
        executionSignature,
        timestamp: nowIso(),
        action: r.action,
        decision,
        executionResult,
    });
    const identityOf = (ctx) => ({
        actorId: ctx?.actorId ?? ctx?.userId ?? null,
        actorType: ctx?.actorType ?? null,
        tenantId: ctx?.tenantId ?? ctx?.organizationId ?? null,
        organizationId: ctx?.organizationId ?? ctx?.tenantId ?? null,
        permissions: ctx?.permissions ?? [],
        saasUserId: ctx?.saasUserId ?? (ctx?.actorType === "saas_user" || ctx?.actorType === "SAAS_USER" ? ctx?.actorId ?? null : null),
        timestamp: nowIso(),
    });
    const empty = (ctx) => ({
        identity: identityOf(ctx),
        executionMetrics: { duration: 0, rulesEvaluated: 0, sideEffectsExecuted: 0, rollbackTriggered: false, success: true },
        ok: true,
        effect: "noop",
        runtimeId,
        runtimeSignature: signature,
        timestamp: nowIso(),
        actions: [],
        transitions: [],
        emitted: [],
        emittedEvents: [],
        automations: [],
        automationRuns: [],
        rollbackChain: [],
        trace: [],
        sideEffects: [],
        compensationChain: [],
        stateChanges: [],
        validations: [],
        permissions: [],
        executionTrace: [],
    });
    const matchesCtx = (r, ctx) => {
        if (!ctx)
            return true;
        if (ctx.moduleId && r.sourceModule !== ctx.moduleId)
            return false;
        const cond = r.condition ?? "";
        if (ctx.role && /role==/.test(cond)) {
            const m = cond.match(/role==([\w-]+)/);
            if (m && m[1] !== ctx.role)
                return false;
        }
        if (ctx.state && /state==/.test(cond)) {
            const m = cond.match(/state==([\w-]+)/);
            if (m && m[1] !== ctx.state)
                return false;
        }
        return true;
    };
    const enrichSideEffect = (r, e) => {
        sfxCounter += 1;
        return {
            ...e,
            sideEffectId: `sfx_${r.executionId}_${sfxCounter}`,
            ruleId: r.id,
            originatingRuleId: r.id,
            executionId: r.executionId,
            justification: r.justification,
            sourceModule: r.sourceModule,
            sourceFeature: r.sourceFeature,
            projectionSignature: signature,
            effectType: e.kind,
            adapter: "runtime-entity-lifecycle-adapter",
            persisted: false,
            timestamp: nowIso(),
        };
    };
    const decide = (matched, fallbackEffect = "noop", ctx) => {
        const __startedAt = Date.now();
        if (!matched.length) {
            const e = empty(ctx);
            return { ...e, effect: fallbackEffect };
        }
        const actions = [];
        const transitions = [];
        const emitted = [];
        const emittedEvents = [];
        const automations = [];
        const automationRuns = [];
        const rollbackChain = [];
        const trace = [];
        const sideEffects = [];
        const compensationChain = [];
        const stateChanges = [];
        const validations = [];
        const permissions = [];
        let effect = fallbackEffect;
        let message;
        const pushEvent = (r, name) => {
            evtCounter += 1;
            emitted.push(name);
            emittedEvents.push({
                executionId: r.executionId,
                eventId: `evt_${r.executionId}_${evtCounter}`,
                eventName: name,
                originatingRule: r.sourceBusinessRule,
                ruleId: r.id,
                timestamp: nowIso(),
            });
        };
        const pushAutomation = (r, label) => {
            autoCounter += 1;
            automations.push(label);
            automationRuns.push({
                executionId: r.executionId,
                automationId: `auto_${r.executionId}_${autoCounter}`,
                label,
                originatingRule: r.sourceBusinessRule,
                ruleId: r.id,
                startedAt: nowIso(),
                result: "pending",
                timestamp: nowIso(),
            });
        };
        for (const r of matched) {
            actions.push(r.action);
            const decisionKind = r.action.kind === "deny" ? "deny" : r.action.kind === "allow" ? "allow" : "noop";
            trace.push(traceOf(r, decisionKind, r.result ?? r.justification ?? "executed"));
            if (r.rollback) {
                rollbackChain.push(r.rollback.action);
                for (const e of r.rollback.sideEffects ?? [])
                    compensationChain.push(enrichSideEffect(r, e));
            }
            for (const e of r.sideEffects ?? [])
                sideEffects.push(enrichSideEffect(r, e));
            switch (r.action.kind) {
                case "allow":
                    if (effect !== "deny")
                        effect = "allow";
                    permissions.push({
                        action: "allow",
                        ruleId: r.id,
                        executionId: r.executionId,
                        timestamp: nowIso(),
                    });
                    break;
                case "deny":
                    effect = "deny";
                    message = r.action.message;
                    permissions.push({
                        action: "deny",
                        message: r.action.message,
                        ruleId: r.id,
                        executionId: r.executionId,
                        timestamp: nowIso(),
                    });
                    break;
                case "set_state": {
                    const payload = (ctx?.payload ?? {});
                    const prev = payload.previousStatus != null ? String(payload.previousStatus) : (ctx?.state ?? undefined);
                    const rid = payload.recordId ?? null;
                    transitions.push({ to: r.action.to, from: prev });
                    stateChanges.push({
                        to: r.action.to,
                        from: prev,
                        entity: ctx?.entity ?? r.sourceModule,
                        recordId: rid,
                        field: "status",
                        previousValue: prev,
                        nextValue: r.action.to,
                        ruleId: r.id,
                        executionId: r.executionId,
                        sourceExecutableRule: r.id,
                        originatingRule: r.sourceBusinessRule,
                        justification: r.justification,
                        origin: r.origin,
                        timestamp: nowIso(),
                    });
                    break;
                }
                case "emit_event":
                    pushEvent(r, r.action.name);
                    break;
                case "run_automation":
                    pushAutomation(r, r.action.label);
                    break;
                case "validate":
                    validations.push({
                        check: r.action.check,
                        ruleId: r.id,
                        executionId: r.executionId,
                        timestamp: nowIso(),
                    });
                    break;
                default:
                    break;
            }
            for (const eff of r.effects ?? []) {
                if (eff.startsWith("automation:"))
                    pushAutomation(r, eff.slice(11));
                else
                    pushEvent(r, eff);
            }
        }
        return {
            identity: identityOf(ctx),
            executionMetrics: {
                duration: Date.now() - __startedAt,
                rulesEvaluated: matched.length,
                sideEffectsExecuted: sideEffects.length,
                rollbackTriggered: compensationChain.length > 0,
                success: effect !== "deny",
            },
            ok: effect !== "deny",
            effect,
            message,
            runtimeId,
            runtimeSignature: signature,
            timestamp: nowIso(),
            actions,
            transitions,
            emitted,
            emittedEvents,
            automations,
            automationRuns,
            rollbackChain,
            trace,
            sideEffects,
            compensationChain,
            stateChanges,
            validations,
            permissions,
            executionTrace: trace,
        };
    };
    return {
        signature,
        ruleCount: rules.length,
        evaluate(event, ctx) {
            const matched = rules.filter((r) => matchesCtx(r, ctx) &&
                (r.event === event ||
                    r.sourceEvent === event ||
                    (event && r.event?.endsWith(`.${event}`))));
            return decide(matched, "noop", ctx);
        },
        canPerform(action, ctx) {
            const permCheck = evaluatePermissionMap(ctx?.permissions, ctx?.moduleId ?? ctx?.entity, action);
            if (!permCheck.allowed) {
                return { ...empty(ctx), ok: false, effect: "deny", message: permCheck.reason };
            }
            const matched = rules.filter((r) => {
                if (r.kind !== "permission")
                    return false;
                if (!matchesCtx(r, ctx))
                    return false;
                return r.event === action || r.event.endsWith(`.${action}`);
            });
            // default deny quando existe alguma permissão declarada para essa ação
            const anyPermRule = rules.some((r) => r.kind === "permission" && (r.event === action || r.event.endsWith(`.${action}`)));
            if (!matched.length) {
                return anyPermRule
                    ? { ...empty(ctx), ok: false, effect: "deny", message: "not permitted" }
                    : { ...empty(ctx), effect: "allow", ok: true };
            }
            return decide(matched, "allow", ctx);
        },
        transitionState(from, to, ctx) {
            const matched = rules.filter((r) => r.kind === "transition" &&
                matchesCtx(r, ctx) &&
                r.action.kind === "set_state" &&
                r.action.to === to);
            if (!matched.length) {
                return {
                    ...empty(ctx),
                    ok: false,
                    effect: "deny",
                    message: `transition ${from}->${to} não declarada`,
                };
            }
            return decide(matched, "noop", ctx);
        },
        emit(event, ctx) {
            const matched = rules.filter((r) => matchesCtx(r, ctx) &&
                (r.kind === "event" || r.kind === "automation") &&
                (r.event === event || r.sourceEvent === event));
            return decide(matched, "noop", ctx);
        },
        runAutomation(label, ctx) {
            const matched = rules.filter((r) => r.kind === "automation" &&
                matchesCtx(r, ctx) &&
                r.action.kind === "run_automation" &&
                r.action.label === label);
            return decide(matched, "noop", ctx);
        },
        rulesForModule(moduleId) {
            return byModule.get(moduleId) ?? [];
        },
        traceIndex(moduleId) {
            return traceIdx.get(moduleId) ?? null;
        },
    };
}
// Reexport util para consumidores que só precisam de trace
export function traceEntryToRuntimeTrace(entry, signature) {
    return {
        executionId: entry.executionId,
        runtimeId: `rt_${signature}`,
        ruleId: entry.ruleId,
        sourceExecutableRule: entry.ruleId,
        sourceBusinessRule: entry.sourceBusinessRule,
        sourceModule: "",
        sourceFeature: "",
        sourceEvent: "",
        origin: "master_document",
        justification: entry.justification,
        projectionSignature: signature,
        executionSignature: signature,
        timestamp: new Date().toISOString(),
        action: { kind: "allow" },
        decision: "noop",
        executionResult: entry.justification,
    };
}
