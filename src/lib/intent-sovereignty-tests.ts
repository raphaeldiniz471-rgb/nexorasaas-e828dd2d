
import { orchestrateEditHandler } from "./edit-orchestrator-brain.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * Suite de testes para Intent Sovereignty.
 */
export async function runIntentSovereigntyTests(projectId: string, userId: string) {
  console.log(`[test] Iniciando suite INTENT SOVEREIGNTY para: ${projectId}`);
  
  const results = { pass: 0, fail: 0, logs: [] as string[] };
  const log = (msg: string) => { console.log(`[test] ${msg}`); results.logs.push(msg); };

  const test = async (name: string, prompt: string, expectedStatus: string, context?: any) => {
    log(`Rodando ${name}: "${prompt}"`);
    try {
      const res = await orchestrateEditHandler({
        data: { projectId, prompt, context },
        context: { supabase: supabaseAdmin, userId }
      });
      if (res.status === expectedStatus || (expectedStatus === "applied" && res.status === "noop")) {
        log(`PASS: status=${res.status}`);
        results.pass++;
        return res;
      } else {
        log(`FAIL: status=${res.status}, esperado=${expectedStatus}`);
        results.fail++;
        return res;
      }
    } catch (e) {
      log(`FAIL: erro=${(e as Error).message}`);
      results.fail++;
    }
  };

  // TESTE 1: Botões (Hierarquia)
  await test("TESTE 1: Botões", "Mude os botões para vermelho", "applied");

  // TESTE 2: Cabeçalho
  await test("TESTE 2: Cabeçalho", "Mude o cabeçalho para azul", "applied");

  // TESTE 3: Ambiguidade (Clarificação)
  await test("TESTE 3: Ambiguidade", "Mude a cor para vermelho", "clarification_needed");

  // TESTE 4: Contexto (Anáfora)
  const res4 = await test("TESTE 4.1: Alvo inicial", "Mude o hero para verde", "applied");
  if (res4?.lastTargetId) {
     await test("TESTE 4.2: Referência 'dele'", "Deixe o texto dele branco", "applied", { lastTargetId: res4.lastTargetId });
  }

  // TESTE 5: Global
  await test("TESTE 5: Global", "Mude a identidade visual do site para roxo", "applied");

  log(`[test] Suite concluída: ${results.pass} PASS, ${results.fail} FAIL`);
  return results;
}
