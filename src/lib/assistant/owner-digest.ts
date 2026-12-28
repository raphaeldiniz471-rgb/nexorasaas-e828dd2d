// Pure formatter for the owner-only platform digest. Counts come from real rows; nothing is estimated.
export type OwnerDigestCounts = {
  newAccounts: number;
  newProjects: number;
  publishedProjects: number;
  automationFailures: number;
  aiCalls: number;
  aiFailures: number;
};

export function formatOwnerDigest(c: OwnerDigestCounts, date: string): string {
  const aiRate = c.aiCalls ? Math.round((c.aiFailures / c.aiCalls) * 100) : 0;
  const alerts: string[] = [];
  if (c.automationFailures > 0) alerts.push(`${c.automationFailures} falha(s) em automações`);
  if (c.aiCalls > 0 && aiRate >= 10) alerts.push(`${aiRate}% das chamadas de IA falharam`);
  return [
    `Resumo do sistema — últimas 24 h (${date})`,
    `- Novas contas: ${c.newAccounts}`,
    `- Novos projetos: ${c.newProjects} (publicados: ${c.publishedProjects})`,
    `- Chamadas de IA: ${c.aiCalls} (falhas: ${c.aiFailures})`,
    `- Falhas em automações: ${c.automationFailures}`,
    alerts.length ? `Atenção: ${alerts.join("; ")}.` : "Saúde: nenhuma falha relevante registrada.",
  ].join("\n");
}
