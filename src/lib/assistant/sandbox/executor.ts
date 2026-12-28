import { failure, prepareInput, resultSchema, SANDBOX_LIMITS, type SandboxResult } from "./contract";

let active = false;
/** Import from browser event handlers only. Each call destroys its worker and all guest state. */
export async function executeSandbox(code: string, input: unknown, signal?: AbortSignal): Promise<SandboxResult> {
  const inputJson = prepareInput(code, input);
  if (inputJson === null) return failure("invalid_input");
  if (signal?.aborted) return failure("cancelled");
  if (typeof window === "undefined" || typeof Worker === "undefined") return failure("unavailable");
  if (active) return failure("busy");
  active = true;
  return new Promise(resolve => {
    let worker: Worker | undefined;
    let settled = false;
    let started = 0;
    const finish = (result: SandboxResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      worker?.terminate();
      active = false;
      resolve(result);
    };
    const abort = () => finish(failure("cancelled"));
    let timer = setTimeout(() => finish(failure("unavailable")), SANDBOX_LIMITS.startupMs);
    signal?.addEventListener("abort", abort, { once: true });
    try {
      worker = new Worker(new URL("./executor.worker.ts", import.meta.url), { type: "module" });
      worker.onerror = () => finish(failure("unavailable"));
      worker.onmessage = event => {
        if (!started && event.data?.type === "ready") {
          clearTimeout(timer);
          started = performance.now();
          timer = setTimeout(() => finish(failure("timeout", performance.now() - started)), SANDBOX_LIMITS.timeoutMs);
          worker?.postMessage({ code, inputJson });
          return;
        }
        const parsed = resultSchema.safeParse(event.data);
        finish(parsed.success ? parsed.data : failure("invalid_output"));
      };
    } catch { finish(failure("unavailable")); }
  });
}