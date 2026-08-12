/**
 * Script de Verificação Nexora Fase 3
 * Valida se as correções arquiteturais resolveram os bloqueios de APPLICATION.
 */
import { runApplicationSpecification } from "./application-spec.server";
import { buildApplicationUi } from "./application-ui-engine.server";
import { buildApplicationBackend } from "./application-backend-engine.server";
import { ApplicationDatabasePolicy } from "./application-database-policy.server";
import { evaluateProjectQualityGate } from "./project-quality-gate.server";

async function verify() {
  console.log("🚀 Iniciando Verificação de Estabilização NEXORA - Fase 3");

  const testPrompts = [
    "Aplicativo de tarefas com prioridades e prazos",
    "Aplicativo financeiro pessoal para controle de gastos",
    "Agenda de contatos e compromissos",
    "Controle de estoque para pequena loja"
  ];

  for (const prompt of testPrompts) {
    console.log(`\nTesting: "${prompt}"`);
    
    // 1. Spec
    const spec = runApplicationSpecification(prompt);
    
    // 2. Materialização
    const ui = buildApplicationUi(spec);
    const backend = buildApplicationBackend(spec);
    const db = ApplicationDatabasePolicy(spec);
    
    const compositeSpec = {
      ...spec,
      applicationUi: ui,
      applicationBackend: backend,
      applicationDb: db,
      applicationDatabase: db, // Alias para compatibilidade
      intent: "application",
      projectIntent: "application",
      pages: ui.screens.map(s => ({
        slug: s.route,
        type: s.kind,
        navigation: true,
        sections: s.components.map(c => ({ 
          kind: c,
          props: {
            entity: s.entity,
            href: s.route,
            label: s.title
          }
        }))
      })),
      navigation: ui.navigation.map(n => ({
        label: n.label,
        href: n.route
      }))
    };

    // 3. Auditoria
    const result = await evaluateProjectQualityGate(prompt, compositeSpec, "application", {
      userId: "00000000-0000-0000-0000-000000000000",
      tenantId: "00000000-0000-0000-0000-000000000000",
      role: "admin",
      capabilities: ["QUALITY_CHECK"],
      traceId: "test-trace"
    });

    console.log(`Status: ${result.approved ? "✅ APROVADO" : "❌ BLOQUEADO"}`);
    if (!result.approved) {
      console.log(`Erros: ${result.reasons.join(", ")}`);
    } else {
      const hasAuth = compositeSpec.pages.some(p => p.slug === "/login");
      console.log(`- Camada de Auth: ${hasAuth ? "✅ Presente" : "❌ Ausente"}`);
      console.log(`- Camada de API: ${backend.required ? "✅ Presente" : "❌ Ausente"}`);
    }
  }
}

verify().catch(console.error);
