import { expect, it, vi } from "vitest";
import { createSharedSubscription } from "./shared-subscription";

it("shares a channel and cleans it only after the last consumer leaves", async () => {
  const dispose = vi.fn();
  const start = vi.fn(async (_key: string) => dispose);
  const acquire = createSharedSubscription(start);
  const a = acquire("owner"), b = acquire("owner");
  await Promise.resolve();
  expect(start).toHaveBeenCalledTimes(1);
  a(); a();
  expect(dispose).not.toHaveBeenCalled();
  b();
  expect(dispose).toHaveBeenCalledTimes(1);
});

it("cleans a pending subscription when its consumer leaves before authentication resolves", async () => {
  const dispose = vi.fn();
  let finish: ((dispose: () => void) => void) | undefined;
  const acquire = createSharedSubscription<string>(() => new Promise((resolve) => { finish = resolve; }));
  acquire("owner")();
  finish?.(dispose);
  await Promise.resolve();
  expect(dispose).toHaveBeenCalledTimes(1);
});