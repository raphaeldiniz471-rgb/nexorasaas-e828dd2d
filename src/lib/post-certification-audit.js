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
        { intent: "website", prompt: "Crie um site profissional para uma barbearia." },
        { intent: "website", prompt: "Crie um site profissional para uma barbearia e adicione um botão Agendar Agora com o link https://exemplo.com/agendamento." }
    ];
    const results = [];
    for (const test of tests) {
        console.log("\n[AUDIT] Testando: " + test.prompt + " (Intent Esperado: " + test.intent.toUpperCase() + ")");
        const detectedIntent = classifyProjectIntent(test.prompt);
        console.log("- Intent Detectado: " + detectedIntent);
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
                pages: ui.screens.map((s) => ({ slug: s.route, type: s.kind, sections: s.components.map((c) => ({ kind: c })) }))
            };
        }
        else {
            spec = {
                projectIntent: detectedIntent,
                intent: detectedIntent,
                entities: test.intent === "website" ? [] : [{ name: "Cliente", fields: [{ name: "nome", type: "text" }] }],
                pages: [
                    { slug: "home", type: detectedIntent === "website" ? "landing" : "dashboard", sections: [{ kind: "hero" }] }
                ],
                blueprint: {
                    pages: [
                        { slug: "home", type: detectedIntent === "website" ? "landing" : "dashboard", sections: [{ kind: "hero", props: { cta: "Entrar", primaryCta: { label: "Entrar" } } }] }
                    ]
                }
            };
        }
        const report = await evaluateProjectQualityGate(test.prompt, spec, detectedIntent, {
            userId: "00000000-0000-0000-0000-000000000000",
            tenantId: "00000000-0000-0000-0000-000000000000",
            role: "admin",
            capabilities: ["QUALITY_CHECK"]
        });
        console.log("- Status Quality Gate: " + (report.approved ? "✅ APROVADO" : "❌ BLOQUEADO"));
        if (!report.approved) {
            console.log("  - Erro: " + report.errorCode);
            console.log("  - Razões: " + report.reasons.join(", "));
        }
        const { auditProjectContamination } = await import("./project-context-contamination-auditor.server");
        const contamination = await auditProjectContamination(detectedIntent, spec);
        console.log("- Contaminação: " + contamination.level + " (Score: " + contamination.score + ")");
        results.push({
            prompt: test.prompt,
            expected: test.intent,
            detected: detectedIntent,
            approved: report.approved,
            contamination: contamination.level,
            score: contamination.score
        });
    }
    console.log("\n====================================================");
    console.log("RELATÓRIO FINAL DE AUDITORIA 360°");
    console.log("====================================================");
    console.log(JSON.stringify(results, null, 2));
}
audit().catch(console.error);
