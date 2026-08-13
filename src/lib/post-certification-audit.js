import { runApplicationSpecification } from "./application-spec.server";
import { buildApplicationUi } from "./application-ui-engine.server";
import { buildApplicationBackend } from "./application-backend-engine.server";
import { ApplicationDatabasePolicy } from "./application-database-policy.server";
import { evaluateProjectQualityGate } from "./project-quality-gate.server";
import { classifyProjectIntent } from "./project-intent-classifier";
async function audit() {
    console.log("====================================================");
    console.log("NEXORA — POST-CERTIFICATION AUDIT 360°");
    console.log("====================================================");
    const tests = [
        { intent: "application", prompt: "Crie um aplicativo de gerenciamento de clientes." },
        { intent: "saas", prompt: "Crie um SaaS de gerenciamento de clientes." },
        { intent: "website", prompt: "Crie um site profissional para uma empresa de gerenciamento de clientes." },
        { intent: "website", prompt: "Crie um site profissional para uma barbearia." }
    ];
    const results = [];
    for (const test of tests) {
        const detectedIntent = classifyProjectIntent(test.prompt);
        let spec = {};
        if (detectedIntent === "application") {
            const appSpec = runApplicationSpecification(test.prompt);
            const ui = buildApplicationUi(appSpec);
            const backend = buildApplicationBackend(appSpec);
            const db = ApplicationDatabasePolicy(appSpec);
            spec = {
                ...appSpec,
                applicationUi: ui,
                applicationBackend: backend,
                applicationDatabase: db,
                projectIntent: "application",
                intent: "application",
                entities: appSpec.entities,
                pages: ui.screens.map((s) => ({
                    slug: s.route,
                    type: s.kind,
                    sections: s.components.map((c) => ({ kind: c, props: { entity: s.entity } }))
                }))
            };
        }
        else {
            spec = {
                projectIntent: detectedIntent,
                intent: detectedIntent,
                entities: test.intent === "website" ? [] : [{ name: "Cliente", fields: [{ name: "nome", type: "text" }] }],
                pages: [
                    { slug: "/", type: "landing", sections: [{ kind: "hero", props: { cta: "Entrar" } }] },
                    { slug: "/login", type: "form", sections: [{ kind: "auth-split" }] },
                    { slug: "/signup", type: "form", sections: [{ kind: "auth-split" }] },
                    { slug: "/recover-password", type: "form", sections: [{ kind: "auth-split" }] }
                ],
                blueprint: {
                    pages: [
                        { slug: "/", type: "landing", sections: [{ kind: "hero", props: { cta: "Entrar", primaryCta: { label: "Entrar" } } }] }
                    ]
                }
            };
        }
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
            contamination: contamination.level,
            score: contamination.score
        });
    }
    console.log("AUDIT_RESULT_START");
    console.log(JSON.stringify(results, null, 2));
    console.log("AUDIT_RESULT_END");
}
audit().catch(err => {
    console.error("FATAL_AUDIT_ERROR", err);
});
