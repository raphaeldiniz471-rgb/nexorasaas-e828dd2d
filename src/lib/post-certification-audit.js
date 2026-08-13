import { runApplicationSpecification } from "./application-spec.server";
import { buildApplicationUi } from "./application-ui-engine.server";
import { buildApplicationBackend } from "./application-backend-engine.server";
import { ApplicationDatabasePolicy } from "./application-database-policy.server";
import { evaluateProjectQualityGate } from "./project-quality-gate.server";
import { classifyProjectIntent } from "./project-intent-classifier";
async function audit() {
    const tests = [
        { intent: "application", prompt: "Crie um aplicativo de gerenciamento de clientes." },
        { intent: "saas", prompt: "Crie um SaaS de gerenciamento de clientes." },
        { intent: "website", prompt: "Crie um site profissional para uma empresa de gerenciamento de clientes." },
        { intent: "website", prompt: "Crie um site profissional para uma barbearia." }
    ];
    const results = [];
    for (const test of tests) {
        const detectedIntent = classifyProjectIntent(test.prompt);
        let spec = {
            projectId: "test-" + Math.random().toString(36).slice(2),
            projectIntent: detectedIntent,
            intent: detectedIntent
        };
        if (detectedIntent === "application") {
            const appSpec = runApplicationSpecification(test.prompt);
            const ui = buildApplicationUi(appSpec);
            const backend = buildApplicationBackend(appSpec);
            const db = ApplicationDatabasePolicy(appSpec);
            spec = {
                ...spec,
                ...appSpec,
                applicationUi: ui,
                applicationBackend: backend,
                applicationDatabase: db,
                applicationDb: db,
                entities: appSpec.entities,
                pages: ui.screens.map((s) => ({
                    slug: s.route,
                    type: s.kind,
                    title: s.title,
                    entity: s.entity,
                    sections: s.components.map((c) => ({ kind: c, props: { entity: s.entity } }))
                })),
                navigation: ui.navigation.map((n) => ({ label: n.label, route: n.route })),
                rls: true,
                validation: true,
                cors: true,
                csrf: true
            };
        }
        else {
            spec = {
                ...spec,
                entities: test.intent === "website" ? [] : [{ name: "Cliente", fields: [{ name: "nome", type: "text" }], rls: true }],
                pages: [
                    { slug: "/", type: "landing", sections: [{ kind: "hero", props: { cta: "Entrar" } }] },
                    { slug: "/login", type: "form", sections: [{ kind: "auth-split" }] },
                    { slug: "/signup", type: "form", sections: [{ kind: "auth-split" }] },
                    { slug: "/recover-password", type: "form", sections: [{ kind: "auth-split" }] }
                ],
                blueprint: {
                    pages: [
                        { slug: "/", type: "landing", sections: [{ kind: "hero", props: { cta: "Entrar", primaryCta: { label: "Entrar" }, signupCtaHref: "/signup", loginCtaHref: "/login" } }] }
                    ]
                },
                navigation: [{ label: "Home", route: "/" }],
                rls: true,
                validation: true,
                cors: true,
                csrf: true,
                permissions: ["admin"],
                roles: ["admin"]
            };
        }
        try {
            const report = await evaluateProjectQualityGate(test.prompt, spec, detectedIntent, {
                userId: "00000000-0000-0000-0000-000000000000",
                tenantId: "00000000-0000-0000-0000-000000000000",
                role: "admin",
                capabilities: ["QUALITY_CHECK"],
                traceId: "test-audit-360"
            });
            const { auditProjectContamination } = await import("./project-context-contamination-auditor.server");
            const contamination = await auditProjectContamination(detectedIntent, spec);
            results.push({
                prompt: test.prompt,
                expected: test.intent,
                detected: detectedIntent,
                approved: report.approved,
                errorCode: report.errorCode,
                reasons: report.reasons,
                contamination: contamination.level,
                score: contamination.score
            });
        }
        catch (e) {
            results.push({
                prompt: test.prompt,
                error: e.message
            });
        }
    }
    console.log("AUDIT_RESULT_START");
    console.log(JSON.stringify(results, null, 2));
    console.log("AUDIT_RESULT_END");
}
audit().catch(err => {
    console.error("FATAL_AUDIT_ERROR", err);
});
