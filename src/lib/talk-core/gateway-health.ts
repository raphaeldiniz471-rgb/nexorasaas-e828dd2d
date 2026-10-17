/**
 * Saúde do gateway de IA (estado em memória do processo, sem dados do usuário).
 * 402/403 de crédito pausam chamadas por um intervalo — evita esperar por uma
 * chamada que certamente falhará e permite resposta honesta imediata.
 */
export type AiHealth = "ok" | "no_credits" | "error";

const PAUSE_MS = 5 * 60_000;
let state: { status: AiHealth; until: number } = { status: "ok", until: 0 };

export function recordAiResult(status: number | "ok", now = Date.now()): void {
  if (status === "ok") state = { status: "ok", until: 0 };
  else if (status === 402 || status === 403) state = { status: "no_credits", until: now + PAUSE_MS };
  else state = { status: "error", until: 0 };
}

/** true quando a IA está pausada por falta de créditos (dentro da janela). */
export function aiPaused(now = Date.now()): boolean {
  return state.status === "no_credits" && now < state.until;
}

export function aiHealth(now = Date.now()): AiHealth {
  if (state.status === "no_credits" && now >= state.until) return "ok";
  return state.status;
}

export function __resetAiHealth(): void {
  state = { status: "ok", until: 0 };
}
