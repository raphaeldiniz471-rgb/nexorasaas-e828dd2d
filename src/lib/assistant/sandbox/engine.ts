import type { QuickJSWASMModule } from "quickjs-emscripten-core";
import { failure, resultSchema, SANDBOX_LIMITS, type SandboxResult } from "./contract";

/** Only called inside a disposable browser worker (or by unit tests). No host APIs are exposed. */
export function evaluateCode(module: QuickJSWASMModule, code: string, inputJson: string): SandboxResult {
  const start = performance.now();
  const runtime = module.newRuntime();
  runtime.setMemoryLimit(SANDBOX_LIMITS.memoryBytes);
  runtime.setMaxStackSize(SANDBOX_LIMITS.stackBytes);
  runtime.setInterruptHandler(() => performance.now() - start >= SANDBOX_LIMITS.timeoutMs);
  const context = runtime.newContext();
  try {
    // Capture serialization before untrusted code runs; JSON crosses the boundary, never handles/functions.
    const result = context.evalCode(`(() => {
      const serialize = JSON.stringify.bind(JSON);
      const parse = JSON.parse.bind(JSON);
      const finite = Number.isFinite.bind(Number);
      const isArray = Array.isArray.bind(Array);
      const logs = [];
      const console = Object.freeze({log: (...args) => {
        if (logs.length < ${SANDBOX_LIMITS.logCount}) logs.push(args.map(x => String(x).slice(0, ${SANDBOX_LIMITS.logLength})).join(' ').slice(0, ${SANDBOX_LIMITS.logLength}));
      }});
      const input = parse(${JSON.stringify(inputJson)});
      const run = Function('input', 'console', ${JSON.stringify('"use strict";\n' + code)});
      const data = run(input, console);
      if (!data || typeof data !== 'object' || isArray(data) || typeof data.then === 'function') throw new Error('invalid output');
      const text = serialize({data, logs}, (_key, value) => {
        if (typeof value === 'number' && !finite(value)) throw new Error('nonfinite');
        if (typeof value === 'function' || typeof value === 'undefined' || typeof value === 'symbol' || typeof value === 'bigint') throw new Error('nonjson');
        return value;
      });
      if (text.length > ${SANDBOX_LIMITS.outputBytes}) throw new Error('output too large');
      return text;
    })()`, "analysis.js", { type: "global" });
    try {
      if (result.error) return failure(performance.now() - start >= SANDBOX_LIMITS.timeoutMs ? "timeout" : "execution_error", performance.now() - start);
      const text: unknown = context.dump(result.value);
      if (typeof text !== "string" || new TextEncoder().encode(text).length > SANDBOX_LIMITS.outputBytes) return failure("invalid_output", performance.now() - start);
      const parsed = JSON.parse(text);
      const checked = resultSchema.safeParse({ status: "success", executionTimeMs: performance.now() - start, data: parsed.data, logs: parsed.logs });
      return checked.success ? checked.data : failure("invalid_output", performance.now() - start);
    } finally { result.dispose(); }
  } catch { return failure("execution_error", performance.now() - start); }
  finally { context.dispose(); runtime.dispose(); }
}