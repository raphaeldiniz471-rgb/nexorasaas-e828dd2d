/** Barramento de eventos entre módulos do V2 (puro, sem acoplamento direto). */
export type V2Handler<T = unknown> = (payload: T) => void;

export function createEventBus() {
  const map = new Map<string, Set<V2Handler>>();
  return {
    on<T>(event: string, h: V2Handler<T>): () => void {
      const set = map.get(event) ?? new Set();
      set.add(h as V2Handler);
      map.set(event, set);
      return () => set.delete(h as V2Handler);
    },
    /** Erro num ouvinte não impede os demais nem quem emitiu. */
    emit<T>(event: string, payload: T): { delivered: number; failed: number } {
      let delivered = 0, failed = 0;
      for (const h of map.get(event) ?? []) {
        try { h(payload); delivered++; } catch { failed++; }
      }
      return { delivered, failed };
    },
  };
}
