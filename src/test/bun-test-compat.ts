/**
 * Camada de compatibilidade `bun:test` → Vitest.
 *
 * Permite que TODOS os testes rodem nos dois runners sem duplicação:
 *   - `bun test` resolve `bun:test` nativamente;
 *   - `vitest` resolve `bun:test` para este módulo via alias em vitest.config.ts.
 */
import {
  describe,
  it,
  test,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  vi,
} from "vitest";

/** `mock` do bun:test equivale a `vi.fn` do Vitest. */
const mock = Object.assign((fn?: (...args: unknown[]) => unknown) => vi.fn(fn as never), {
  module: (path: string, factory: () => unknown) => vi.doMock(path, factory as never),
  restore: () => vi.restoreAllMocks(),
});

const spyOn = vi.spyOn;
const jest = vi;
const setSystemTime = (t?: Date | number) => (t === undefined ? vi.useRealTimers() : vi.setSystemTime(t));

export {
  describe,
  it,
  test,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  mock,
  spyOn,
  jest,
  setSystemTime,
};
