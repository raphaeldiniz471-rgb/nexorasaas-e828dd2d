import { AsyncLocalStorage } from "node:async_hooks";

type Lifecycle = { waitUntil: (promise: Promise<unknown>) => void };
const scope = new AsyncLocalStorage<Lifecycle | null>();

export function withRequestLifecycle<T>(ctx: unknown, operation: () => T): T {
  const lifecycle = ctx && typeof ctx === "object" && "waitUntil" in ctx && typeof ctx.waitUntil === "function"
    ? ctx as Lifecycle : null;
  return scope.run(lifecycle, operation);
}

/** Production keeps work alive after 202; development awaits it if no context. */
export async function deferRequestWork(operation: () => Promise<unknown>): Promise<void> {
  const work = operation().catch(() => undefined);
  const ctx = scope.getStore();
  if (ctx) ctx.waitUntil(work);
  else await work;
}