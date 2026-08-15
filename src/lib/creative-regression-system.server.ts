import { CreativeQualityScore } from "./creative-quality-consolidator.server";
import { CreativeDesignState } from "./creative-orchestrator.server";

export async function checkCreativeRegression(projectId: string, newScore: CreativeQualityScore) {
  // TODO: Buscar versão anterior do banco
  const previousScore = 75; // Mock para lógica
  
  return {
    isRegression: newScore.total < previousScore,
    delta: newScore.total - previousScore
  };
}

export async function recordCreativeVersion(projectId: string, state: CreativeDesignState, score: CreativeQualityScore) {
  // Registro de versão estável no histórico para aprendizagem agregada V35
  console.log(`[Creative Regression] Project ${projectId} recorded with score ${score.total}`);
}
