import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";
import { resolve } from "node:path";

/**
 * Suíte unificada: os mesmos arquivos rodam em `bun test` e em `vitest run`.
 * O alias abaixo é a única diferença entre os runners.
 */
export default defineConfig({
  plugins: [tsconfigPaths()],
  resolve: {
    alias: {
      "bun:test": resolve(import.meta.dirname, "src/test/bun-test-compat.ts"),
      "@": resolve(import.meta.dirname, "src"),
    },
  },
  test: {
    include: ["src/**/__tests__/**/*.test.ts", "src/**/*.test.ts", "src/**/*.test.tsx"],
    environment: "node",
    testTimeout: 60_000,
    hookTimeout: 60_000,
    pool: "threads",
    reporters: ["default"],
  },
});
