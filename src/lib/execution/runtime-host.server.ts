/**
 * NEXORA EXECUTION ENGINE V1 — RUNTIME HOST + SMOKE TEST REAL.
 *
 * Sobe o processo do aplicativo gerado numa porta, faz health check HTTP real
 * e roda smoke tests contra o runtime. "routes.includes('/')" nunca é health.
 */
import type { ApplicationContract } from "./contract";
import type { ExecutionSandbox } from "./execution-sandbox.server";

export type RuntimeStatus = "STARTING" | "RUNNING" | "UNHEALTHY" | "CRASHED" | "STOPPED" | "UNAVAILABLE";

export type RuntimeHandle = {
  runtimeId: string;
  applicationId: string;
  processId: number | null;
  port: number | null;
  status: RuntimeStatus;
  startedAt: string;
  healthStatus: "PASS" | "FAIL" | "UNKNOWN";
  url: string | null;
  logs: string[];
  stop: () => Promise<void>;
};

function pickPort(): number {
  return 41000 + Math.floor(Math.random() * 4000);
}

async function probe(url: string, timeoutMs = 3000): Promise<{ ok: boolean; status: number | null; body: string }> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(t);
    const body = await res.text().catch(() => "");
    return { ok: res.ok, status: res.status, body };
  } catch {
    return { ok: false, status: null, body: "" };
  }
}

/** Inicia o runtime real do aplicativo gerado. */
export async function startRuntimeHost(
  contract: ApplicationContract,
  sandbox: ExecutionSandbox,
): Promise<RuntimeHandle> {
  const runtimeId = `rt_${contract.metadata.applicationId.slice(0, 8)}_${Date.now().toString(36)}`;
  const startedAt = new Date().toISOString();
  const logs: string[] = [];
  const idle: RuntimeHandle = {
    runtimeId,
    applicationId: contract.metadata.applicationId,
    processId: null,
    port: null,
    status: "UNAVAILABLE",
    startedAt,
    healthStatus: "UNKNOWN",
    url: null,
    logs,
    stop: async () => {},
  };

  const { sandboxCapability } = await import("./execution-sandbox.server");
  const cap = await sandboxCapability();
  if (!cap.available || !sandbox.workspace) {
    logs.push(`runtime indisponível: ${cap.reason}`);
    return idle;
  }

  const cp: any = await import(/* @vite-ignore */ "node:child_process");
  const port = pickPort();
  const child = cp.spawn("bun", ["run", "preview", "--port", String(port), "--host", "127.0.0.1"], {
    cwd: sandbox.workspace,
    env: { PATH: process.env["PATH"] ?? "", HOME: sandbox.workspace, PORT: String(port), NODE_ENV: "production" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout?.on("data", (d: any) => logs.push(String(d).slice(0, 500)));
  child.stderr?.on("data", (d: any) => logs.push(String(d).slice(0, 500)));

  let crashed = false;
  child.on("close", () => {
    crashed = true;
  });

  const url = `http://127.0.0.1:${port}`;
  const stop = async () => {
    try {
      child.kill("SIGKILL");
    } catch {
      /* ignore */
    }
  };

  // Health check real: consulta HTTP até responder ou estourar o prazo.
  for (let i = 0; i < 30; i++) {
    if (crashed) {
      return { ...idle, status: "CRASHED", processId: child.pid ?? null, port, url, healthStatus: "FAIL", stop };
    }
    const res = await probe(`${url}${contract.runtime.healthRoute}`);
    if (res.ok) {
      return { ...idle, status: "RUNNING", processId: child.pid ?? null, port, url, healthStatus: "PASS", stop };
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return { ...idle, status: "UNHEALTHY", processId: child.pid ?? null, port, url, healthStatus: "FAIL", stop };
}

export type SmokeResult = {
  status: "PASSED" | "FAILED" | "UNSUPPORTED_ENVIRONMENT";
  checks: { route: string; httpStatus: number | null; ok: boolean; hasHtml: boolean; hasScript: boolean }[];
  applicationIsRunning: boolean;
};

/** Smoke test real contra o runtime — diferencia ROUTE_EXISTS de APPLICATION_IS_RUNNING. */
export async function runSmokeTests(contract: ApplicationContract, runtime: RuntimeHandle): Promise<SmokeResult> {
  if (!runtime.url || runtime.status === "UNAVAILABLE") {
    return { status: "UNSUPPORTED_ENVIRONMENT", checks: [], applicationIsRunning: false };
  }
  const routes = Array.from(new Set(["/", ...contract.routes.filter((r) => !r.auth).map((r) => r.path)])).slice(0, 8);
  const checks: SmokeResult["checks"] = [];
  for (const route of routes) {
    const res = await probe(`${runtime.url}${route}`);
    checks.push({
      route,
      httpStatus: res.status,
      ok: res.ok,
      hasHtml: /<html|<div|<main/i.test(res.body),
      hasScript: /<script/i.test(res.body),
    });
  }
  const root = checks.find((c) => c.route === "/");
  const applicationIsRunning = Boolean(root?.ok && root.hasHtml && root.hasScript);
  const failed = checks.filter((c) => !c.ok);
  return {
    status: applicationIsRunning && !failed.length ? "PASSED" : "FAILED",
    checks,
    applicationIsRunning,
  };
}
