export async function checkCreativeRegression(projectId, newScore) {
    // TODO: Buscar versão anterior do banco
    const previousScore = 75; // Mock para lógica
    return {
        isRegression: newScore.total < previousScore,
        delta: newScore.total - previousScore
    };
}
export async function recordCreativeVersion(projectId, state, score) {
    // Registro de versão estável no histórico para aprendizagem agregada V35
    console.log(`[Creative Regression] Project ${projectId} recorded with score ${score.total}`);
}
