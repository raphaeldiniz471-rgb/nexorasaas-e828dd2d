// Regras puras da navegação por gesto Chat ⇄ Preview (mobile).
export const SWIPE_CONFIG = {
  minDistance: 32, // px
  minVelocity: 0.18, // px/ms (critério adicional, nunca obrigatório)
  fastMinDistance: 12, // flick rápido ainda exige gesto mínimo
  resistance: 0.18, // resistência visual além das bordas
  durationMs: 180,
  easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  decideThreshold: 12, // px antes de decidir o eixo (tolera o arco do polegar)
  horizontalBias: 0.85, // dx precisa superar dy * bias (~50° de tolerância)
} as const;

export type Pane = 1 | 2; // 1 chat · 2 preview

export function decideAxis(dx: number, dy: number): "h" | "v" | null {
  const t = SWIPE_CONFIG.decideThreshold;
  if (Math.abs(dx) < t && Math.abs(dy) < t) return null;
  return Math.abs(dx) > Math.abs(dy) * SWIPE_CONFIG.horizontalBias ? "h" : "v";
}

/** Preview fica à direita: dedo para a esquerda (dx<0) abre Preview; para a direita volta ao Chat. */
export function resolveSwipe(cur: Pane, dx: number, velocity: number): Pane {
  const c = SWIPE_CONFIG;
  const far = Math.abs(dx) >= c.minDistance;
  const fast = Math.abs(velocity) >= c.minVelocity && Math.abs(dx) >= c.fastMinDistance && Math.sign(velocity) === Math.sign(dx);
  if (!far && !fast) return cur;
  if (cur === 1 && dx < 0) return 2;
  if (cur === 2 && dx > 0) return 1;
  return cur;
}

const HINT_PREFIX = "nx-swipe-hint:";
type Store = Pick<Storage, "getItem" | "setItem">;

export function hintSeen(store: Store | null, projectId: string | null): boolean {
  if (!store || !projectId) return true;
  try { return store.getItem(HINT_PREFIX + projectId) === "1"; } catch { return true; }
}

export function markHintSeen(store: Store | null, projectId: string | null) {
  if (!store || !projectId) return;
  try { store.setItem(HINT_PREFIX + projectId, "1"); } catch { /* ignore */ }
}
