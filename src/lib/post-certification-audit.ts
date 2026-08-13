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
    console.log(\`\n[AUDIT] Testando: "\${test.prompt}" (Intent Esperado: \${test.intent.toUpperCase()})\`);
    
    // 1. Classificação de Intenção
    const detectedIntent = classifyProjectIntent(test.prompt);
    console.log(\`- Intent Detectado: \${detectedIntent}\`);

    // 2. Materialização (Mock do pipeline real)
    let spec: any = {};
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
            intent: "application"
        };
    } else {
        // Mock simplificado para SaaS/Website para auditoria de estrutura
        spec = {
            projectIntent: detectedIntent,
            intent: detectedIntent,
            entities: test.intent === "website" ? [] : [{ name: "Cliente", fields: [{ name: "nome", type: "text" }] }],
            pages: [
                { slug: "home", type: detectedIntent === "website" ? "landing" : "dashboard", sections: [{ kind: "hero" }] }
            ]
        };
    }

    // 3. Auditoria de Qualidade
    const report = await evaluateProjectQualityGate(test.prompt, spec, detectedIntent as string, {
        userId: "test-user",
        tenantId: "test-tenant",
        role: "admin",
        capabilities: ["QUALITY_CHECK"]
    });

    console.log(\`- Status Quality Gate: \${report.approved ? "✅ APROVADO" : "❌ BLOQUEADO"}\`);
    if (!report.approved) {
        console.log(\`  - Erro: \${report.errorCode}\`);
        console.log(\`  - Razões: \${report.reasons.join(", ")}\`);
    }

    // 4. Verificação de Contaminação (B6.2)
    const { auditProjectContamination } = await import("./project-context-contamination-auditor.server");
    const contamination = await auditProjectContamination(detectedIntent as any, spec);
    console.log(\`- Contaminação: \${contamination.level} (Score: \${contamination.score})\`);
    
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
  console.table(results);
}

audit().catch(console.error);
