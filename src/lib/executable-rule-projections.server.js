function shortEvent(mid, evt) {
    const prefix = `${mid}.`;
    return evt.startsWith(prefix) ? evt.slice(prefix.length) : evt;
}
function projectManifest(base, rules, executionSignature) {
    const mid = base.moduleId;
    const states = new Set();
    const transitions = [];
    const events = new Set();
    const policies = [];
    const validations = [];
    const automations = [];
    const permissions = {};
    const trace = {
        states: {}, transitions: {}, events: {}, validations: {}, policies: {}, automations: {}, permissions: {},
    };
    const traceEntry = (r) => ({
        executionId: r.executionId,
        ruleId: r.id,
        sourceBusinessRule: r.sourceBusinessRule,
        justification: r.justification,
    });
    for (const r of rules) {
        if (r.kind === "transition" && r.action.kind === "set_state") {
            const from = r.condition.replace(/^state==/, "");
            const to = r.action.to;
            const on = shortEvent(mid, r.event);
            if (from) {
                states.add(from);
                trace.states[from] ??= traceEntry(r);
            }
            if (to) {
                states.add(to);
                trace.states[to] ??= traceEntry(r);
            }
            transitions.push({ from, to, on });
            trace.transitions[`${from}->${to}@${on}`] = traceEntry(r);
        }
        else if (r.kind === "event") {
            const evt = shortEvent(mid, r.event);
            events.add(evt);
            trace.events[evt] = traceEntry(r);
        }
        else if (r.kind === "policy") {
            policies.push(r.sourceBusinessRule);
            trace.policies[r.sourceBusinessRule] = traceEntry(r);
        }
        else if (r.kind === "validation") {
            validations.push(r.sourceBusinessRule);
            trace.validations[r.sourceBusinessRule] = traceEntry(r);
        }
        else if (r.kind === "automation") {
            automations.push(r.sourceBusinessRule);
            trace.automations[r.sourceBusinessRule] = traceEntry(r);
        }
        else if (r.kind === "permission" && r.action.kind === "allow") {
            const m = /^role==(.+)$/.exec(r.condition);
            if (!m)
                continue;
            const role = m[1];
            const act = shortEvent(mid, r.event);
            const bucket = permissions[role] ?? [];
            if (!bucket.includes(act) && ["read", "create", "update", "delete"].includes(act)) {
                bucket.push(act);
            }
            permissions[role] = bucket;
            trace.permissions[`${role}:${act}`] = traceEntry(r);
        }
    }
    const manifest = {
        moduleId: base.moduleId,
        moduleName: base.moduleName,
        objective: base.objective,
        states: Array.from(states),
        transitions,
        events: Array.from(events),
        rules: policies,
        validations,
        dependencies: base.dependencies,
        automations,
        permissions: Object.keys(permissions).length ? permissions : base.permissions,
        integrations: base.integrations,
        kpis: base.kpis,
        origin: "master_document",
    };
    manifest.__trace = trace;
    manifest.__executionSignature = executionSignature;
    return manifest;
}
export function projectBusinessRulesFromExecutable(executable, originalBusiness) {
    const byModule = new Map();
    for (const r of executable.rules) {
        const arr = byModule.get(r.sourceModule) ?? [];
        arr.push(r);
        byModule.set(r.sourceModule, arr);
    }
    const manifests = originalBusiness.manifests.map((m) => projectManifest(m, byModule.get(m.moduleId) ?? [], executable.signature));
    const traceIndex = new Map();
    for (const m of manifests) {
        if (m.__trace)
            traceIndex.set(m.moduleId, m.__trace);
    }
    const coverage = {
        total: manifests.length,
        withStates: manifests.filter((m) => m.states.length > 0).length,
        withEvents: manifests.filter((m) => m.events.length > 0).length,
        withValidations: manifests.filter((m) => m.validations.length > 0).length,
        withAutomations: manifests.filter((m) => m.automations.length > 0).length,
        withDependencies: manifests.filter((m) => m.dependencies.length > 0).length,
    };
    return {
        manifests,
        coverage,
        signature: `proj_${executable.signature}`,
        __source: "executable_rules",
        __executionSignature: executable.signature,
        __ruleIndex: byModule,
        __traceIndex: traceIndex,
    };
}
/** Fonte oficial de comportamento — Executable quando existe, LEGACY caso contrário. */
export function resolveBehaviorSource(spec) {
    if (spec.executableRules && spec.businessRules) {
        return projectBusinessRulesFromExecutable(spec.executableRules, spec.businessRules);
    }
    if (spec.businessRules) {
        return { ...spec.businessRules, __source: "legacy" };
    }
    return null;
}
/** Índice moduleId → ExecutableRule[] para rastreabilidade em widgets/screens. */
export function executableRuleIndex(executable) {
    const out = new Map();
    if (!executable)
        return out;
    for (const r of executable.rules) {
        const arr = out.get(r.sourceModule) ?? [];
        arr.push(r);
        out.set(r.sourceModule, arr);
    }
    return out;
}
