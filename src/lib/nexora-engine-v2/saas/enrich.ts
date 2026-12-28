/** Enriquecimento do pedido (puro): junta o pedido do dono com o escopo executivo da IA. O pedido do dono sempre vence. */
export function cleanBrief(b: unknown): string {
  return String(b ?? "").replace(/<[^>]*>/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 3500);
}
export function enrichedPrompt(prompt: string, brief: unknown): string {
  const b = cleanBrief(brief);
  return b ? `${prompt}\n\nESCOPO EXECUTIVO (complemento; o pedido acima prevalece em qualquer conflito; nunca vire números, nomes, preços ou depoimentos em dados):\n${b}` : prompt;
}
