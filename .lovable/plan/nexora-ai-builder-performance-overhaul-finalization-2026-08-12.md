# Nexora AI Builder — Performance Overhaul Finalization

Implement autonomous, concurrent, and deterministic performance optimizations for the AI Builder, targeting a <20s delivery time for applications.

## Technical Details

### 1. AI Request Deduplication
- Integrate `src/lib/ai-request-dedup.server.ts` into `src/lib/ai/gateway.server.ts`.
- Wrap the core generation logic in `dedupedCall` using `projectId`, `agent`, `operation`, `inputHash`, and `systemSpecVersion`.
- Ensure trace instrumentation (hit/miss/exec) is recorded in `CreationPerformanceTrace`.

### 2. Database Instrumentation
- Finalize `src/lib/creation-performance-trace.server.ts` to include DB call metrics.
- Implement a lightweight proxy or wrapper for `supabaseAdmin` calls during the creation pipeline to count calls and measure latency.
- Integrate these metrics into the final `CreationPerformanceReport`.

### 3. Application Fast Path & DAG
- Refactor `src/lib/application-engine.server.ts` to use true parallel execution via `Promise.all` for `database`, `backend`, and `frontend`.
- Ensure all engines derive from a shared, validated `ApplicationSpec`.
- Implement `Fast Quality Gate` (essential checks only) to allow immediate delivery.

### 4. Background Deep Audit
- Move heavy audits (P5, P6, Universal Benchmark) to a background execution flow.
- Ensure `runApplicationPipeline` returns as soon as `Fast Quality Gate` passes.
- Create a background worker pattern (or utilize existing job queue) to process `Deep Audit` asynchronously.

### 5. UI Streaming & Progress
- Update `src/routes/_authenticated/ai-builder.tsx` to handle real-time progress events from the backend.
- Implement a server-sent events (SSE) or polling mechanism to reflect actual stage transitions (analyzing -> spec -> db -> backend -> frontend -> ready).

### 6. Measurement & Verification
- Create `src/lib/__tests__/performance-benchmark.test.ts` to measure BEFORE/AFTER metrics.
- Targets: Simple Application (10-15s), FinanceFlow (20s).
- Generate a final report identifying the primary remaining bottleneck.

## Constraints
- Do not remove existing agents, brains, or audits.
- Preserve technical sovereignty (no external mocks).
- Maintain RLS and security integrity.
