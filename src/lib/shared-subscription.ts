/** Client-side lifecycle primitive: one subscription per key, disposed after its last consumer. */
export function createSharedSubscription<K>(start: (key: K) => Promise<() => void>) {
  const entries = new Map<K, { users: number; dispose: (() => void) | null }>();
  return (key: K) => {
    let entry = entries.get(key);
    if (!entry) {
      entry = { users: 0, dispose: null };
      entries.set(key, entry);
      const current = entry;
      void start(key).then((dispose) => {
        if (current.users === 0) dispose();
        else current.dispose = dispose;
      }).catch(() => { /* Query refetch remains available when realtime is unavailable. */ });
    }
    entry.users++;
    const current = entry;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      current.users--;
      if (current.users === 0) {
        if (entries.get(key) === current) entries.delete(key);
        current.dispose?.();
      }
    };
  };
}