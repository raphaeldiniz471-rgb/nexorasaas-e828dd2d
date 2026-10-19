/**
 * Gateway de IA para apps gerados pelo V2 (puro): saldo antes da chamada,
 * débito só após sucesso (reserva ≠ débito), erros do provedor viram
 * mensagens claras e tarefas longas têm status de fila.
 */
export type AiJobStatus = "pendente" | "processando" | "concluido" | "falhou";

export interface AiWallet { balance: number; reserved: number }

export function canSpend(w: AiWallet, cost: number): boolean {
  return cost > 0 && w.balance - w.reserved >= cost;
}

export function reserve(w: AiWallet, cost: number): AiWallet {
  if (!canSpend(w, cost)) throw new Error("Saldo de créditos insuficiente.");
  return { ...w, reserved: w.reserved + cost };
}

/** Sucesso debita a reserva; falha apenas libera. */
export function settle(w: AiWallet, cost: number, ok: boolean): AiWallet {
  const reserved = Math.max(0, w.reserved - cost);
  return { balance: ok ? w.balance - cost : w.balance, reserved };
}

export function providerErrorMessage(status: number): string {
  if (status === 402) return "Não há créditos disponíveis no provedor de IA. Recarregue o plano ou atualize a chave.";
  if (status === 429) return "Limite de uso do provedor de IA atingido. Tente novamente em instantes.";
  if (status === 401 || status === 403) return "A chave do provedor de IA foi recusada. Verifique a chave cadastrada.";
  if (status >= 500) return "O provedor de IA está indisponível no momento. Tente novamente.";
  return "Não foi possível concluir a geração.";
}

const NEXT: Record<AiJobStatus, AiJobStatus[]> = {
  pendente: ["processando", "falhou"],
  processando: ["concluido", "falhou"],
  concluido: [],
  falhou: [],
};
export function advanceJob(from: AiJobStatus, to: AiJobStatus): AiJobStatus {
  if (!NEXT[from].includes(to)) throw new Error(`Transição inválida: ${from} → ${to}`);
  return to;
}
