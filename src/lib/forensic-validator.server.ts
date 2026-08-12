import { runApplicationPipeline } from "./application-engine.server";
import { evaluateProjectQualityGate } from "./project-quality-gate.server";

/**
 * NEXORA POST-CORRECTION FORENSIC VALIDATOR V4
 * Certifica o contrato atômico: ENTITY -> DATABASE -> BACKEND -> UI.
 */
export async function runForensicValidation() {
  const reports = [];

  // 1. REPRODUÇÃO DO ERRO ORIGINAL (Obrigatório CRUD + API)
  console.log("[Forensic] Test 1: Simple Task Manager (Original Error Reproduction)");
  // Usar prompt em inglês para garantir match com regex deriveEntities (tarefa/task/todo/afazer)
  const taskPrompt = "Create a task manager app called Tasker to manage my todos and activities.";
  const taskSpec = await runApplicationPipeline(
    taskPrompt,
    { projectId: "test-task-manager" }
  );
  
  const entities = (taskSpec.application.spec as any).entities || [];
  console.log(`[Forensic] Entities count: ${entities.length}`);
  if (entities.length > 0) {
    console.log(`[Forensic] Entity 0: ${entities[0].name}`);
  }
  
  const taskGate = await evaluateProjectQualityGate(
    taskPrompt,
    taskSpec.spec,
    "application",
    undefined,
    "test-task-manager"
  );
  
  reports.push({
    test: "Simple Application Contract (Tasks)",
    approved: taskGate.approved,
    reasons: taskGate.reasons,
    metadata: {
      hasApi: (taskSpec.spec as any).applicationBackend?.serverFunctions?.length > 0,
      hasEntities: entities.length > 0,
      hasScreens: (taskSpec.spec as any).blueprint?.pages?.length > 0
    }
  });

  // 2. SETTINGS (Validation of CONFIG_ENTITY + settings-form)
  console.log("[Forensic] Test 2: App with Settings (CONFIG_ENTITY)");
  // Prompt que dispara match de notas/categories ou fallback items, mas forçamos settings no nome
  const settingsPrompt = "Create a settings application to manage notes and profile categories.";
  const settingsSpec = await runApplicationPipeline(
    settingsPrompt,
    { projectId: "test-settings-app" }
  );
  
  const settingsGate = await evaluateProjectQualityGate(
    settingsPrompt,
    settingsSpec.spec,
    "application",
    undefined,
    "test-settings-app"
  );
  
  reports.push({
    test: "Settings Form Recognition",
    approved: settingsGate.approved,
    reasons: settingsGate.reasons,
    metadata: {
      hasEntities: (settingsSpec.application.spec as any).entities?.length > 0,
      hasSettingsForm: (settingsSpec.spec as any).blueprint?.pages?.some((p: any) => 
        p.sections?.some((s: any) => s.kind === "settings-form")
      )
    }
  });

  return reports;
}
