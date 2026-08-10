import { runSaasPipeline } from "./saas-pipeline.server";

export async function testSaasTrava() {
  console.log("Iniciando teste de trava SaaS...");
  try {
    // Tenta rodar o pipeline para um SaaS sem passar o Master Document
    await runSaasPipeline("Crie um SaaS de gestão de academias completo", {});
    console.error("ERRO: O pipeline permitiu a materialização de um SaaS sem Master Document!");
    return { ok: false, error: "PIPELINE_BYPASS_DETECTED" };
  } catch (e) {
    console.log("SUCESSO: Pipeline bloqueado corretamente:", (e as Error).message);
    if ((e as Error).message.includes("Nenhum SaaS pode iniciar a materialização")) {
      return { ok: true };
    }
    return { ok: false, error: "WRONG_ERROR_MESSAGE: " + (e as Error).message };
  }
}
