#!/usr/bin/env node
/**
 * NEXORA EXECUTION WORKER V2 — EXECUTION PLANE (Node.js).
 *
 * Este processo é o ÚNICO lugar onde child_process/npm/tsc/vite/node rodam.
 * O Cloudflare Worker (control plane) apenas cria jobs e consome evidências.
 *
 * Ciclo: claim → workspace → materialize → install → typecheck → build →
 * runtime → health → smoke → logs → artifacts → destroy workspace → result.
 *
 * Variáveis obrigatórias:
 *   NEXORA_CONTROL_PLANE_URL   ex: https://nexorasaas.lovable.app
 *   NEXORA_EXECUTION_WORKER_TOKEN
 * Opcionais:
 *   NEXORA_WORKER_ID, NEXORA_WORKSPACES_ROOT (default /workspaces),
 *   NEXORA_PORT_MIN (41000), NEXORA_PORT_MAX (41999),
 *   NEXORA_MAX_WORKSPACE_MB (1024), NEXORA_MEM_MB (1024),
 *   NEXORA_ALLOWED_HOSTS (csv), NEXORA_ARTIFACT_RETENTION_HOURS (24)
 */
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

const CONTROL_PLANE = (process.env.NEXORA_CONTROL_PLANE_URL || "").replace(/\/$/, "");
const TOKEN = process.env.NEXORA_EXECUTION_WORKER_TOKEN || "";
const WORKER_ID = process.env.NEXORA_WORKER_ID || `worker_${os.hostname()}_${randomUUID().slice(0, 8)}`;
const ROOT = process.env.NEXORA_WORKSPACES_ROOT || "/workspaces";
const PORT_MIN = Number(process.env.NEXORA_PORT_MIN || 41000);
const PORT_MAX = Number(process.env.NEXORA_PORT_MAX || 41999);
const MAX_WORKSPACE_MB = Number(process.env.NEXORA_MAX_WORKSPACE_MB || 1024);
const MEM_MB = Number(process.env.NEXORA_MEM_MB || 1024);
const RETENTION_HOURS = Number(process.env.NEXORA_ARTIFACT_RETENTION_HOURS || 24);
const LEASE_SECONDS = 900;

const DEFAULT_ALLOWED_HOSTS = [
  "registry.npmjs.org",
  "registry.yarnpkg.com",
  "supabase.co",
  "supabase.in",
];
const ALLOWED_HOSTS = (process.env.NEXORA_ALLOWED_HOSTS || "").split(",").map((s) => s.trim()).filter(Boolean)
  .concat(DEFAULT_ALLOWED_HOSTS);

// Segredos internos que NUNCA podem chegar ao aplicativo gerado.
const FORBIDDEN_ENV = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "NEXORA_MASTER_SECRET",
  "NEXORA_DATABASE_PASSWORD",
  "NEXORA_EXECUTION_WORKER_TOKEN",
  "AWS_SECRET_ACCESS_KEY",
  "CLOUDFLARE_API_TOKEN",
];

if (!CONTROL_PLANE || !TOKEN) {
  console.error("NEXORA_CONTROL_PLANE_URL e NEXORA_EXECUTION_WORKER_TOKEN são obrigatórios");
  process.exit(1);
}

// ── Control plane client ────────────────────────────────────────────────────
async function api(pathname, body) {
  const res = await fetch(`${CONTROL_PLANE}/api/public/execution/${pathname}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-nexora-worker-token": TOKEN },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`control-plane ${pathname} ${res.status}: ${await res.text()}`);
  return res.json();
}

const eventBuffer = [];
function emit(job, stage, event, level, message, metadata = {}) {
  eventBuffer.push({
    executionId: job.executionId,
    traceId: job.traceId,
    stage,
    event,
    level: level || "info",
    message: String(message || "").slice(0, 8000),
    metadata,
    timestamp: new Date().toISOString(),
  });
  console.log(`[${job.executionId}] ${event} ${stage} ${message || ""}`);
  if (eventBuffer.length >= 20) return flushEvents();
  return Promise.resolve();
}
async function flushEvents() {
  if (!eventBuffer.length) return;
  const events = eventBuffer.splice(0, eventBuffer.length);
  try {
    await api("events", { events });
  } catch (e) {
    console.error("falha ao enviar eventos:", e.message);
  }
}

// ── Port allocator ──────────────────────────────────────────────────────────
const usedPorts = new Set();
function portFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", () => resolve(false));
    srv.once("listening", () => srv.close(() => resolve(true)));
    srv.listen(port, "127.0.0.1");
  });
}
async function allocatePort() {
  for (let p = PORT_MIN; p <= PORT_MAX; p++) {
    if (usedPorts.has(p)) continue;
    if (await portFree(p)) {
      usedPorts.add(p);
      return p;
    }
  }
  throw new Error("PORT_EXHAUSTED");
}
const releasePort = (p) => usedPorts.delete(p);

// ── Sandbox de processo ─────────────────────────────────────────────────────
function sandboxEnv(extra = {}) {
  const env = {
    PATH: process.env.PATH,
    HOME: extra.HOME || "/tmp",
    LANG: "C.UTF-8",
    NODE_ENV: extra.NODE_ENV || "production",
    NODE_OPTIONS: `--max-old-space-size=${MEM_MB}`,
    NEXORA_ALLOWED_HOSTS: ALLOWED_HOSTS.join(","),
    NEXORA_NETWORK_POLICY: "DENY_BY_DEFAULT",
    ...extra,
  };
  for (const k of FORBIDDEN_ENV) delete env[k];
  return env;
}

function run(command, args, { cwd, timeoutMs = 180000, env = {} }) {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const child = spawn(command, args, {
      cwd,
      env: sandboxEnv(env),
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    });
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {}
    }, timeoutMs);
    child.stdout.on("data", (d) => (stdout += d.toString().slice(0, 20000)));
    child.stderr.on("data", (d) => (stderr += d.toString().slice(0, 20000)));
    child.on("error", (e) => {
      clearTimeout(timer);
      resolve({ command: `${command} ${args.join(" ")}`, exitCode: null, stdout, stderr: stderr + e.message, durationMs: Date.now() - startedAt, timedOut });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({
        command: `${command} ${args.join(" ")}`,
        exitCode: timedOut ? 124 : code,
        stdout: stdout.slice(-16000),
        stderr: (timedOut ? "TIMEOUT\n" : "") + stderr.slice(-16000),
        durationMs: Date.now() - startedAt,
        timedOut,
      });
    });
  });
}

// ── Workspace isolado ───────────────────────────────────────────────────────
async function createWorkspace(executionId) {
  const dir = path.join(ROOT, executionId);
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  return dir;
}

async function materialize(dir, files) {
  let bytes = 0;
  for (const f of files) {
    const rel = path.normalize(f.path).replace(/^(\.\.(\/|\\|$))+/, "");
    const target = path.join(dir, rel);
    if (!target.startsWith(dir + path.sep)) throw new Error(`PATH_ESCAPE: ${f.path}`);
    bytes += Buffer.byteLength(f.content || "", "utf8");
    if (bytes > MAX_WORKSPACE_MB * 1024 * 1024) throw new Error("WORKSPACE_SIZE_LIMIT");
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, f.content ?? "", "utf8");
  }
  return bytes;
}

async function destroyWorkspace(dir, keepArtifacts) {
  try {
    if (keepArtifacts) {
      await fs.rm(path.join(dir, "node_modules"), { recursive: true, force: true });
      await fs.rm(path.join(dir, ".cache"), { recursive: true, force: true });
      return;
    }
    await fs.rm(dir, { recursive: true, force: true });
  } catch {}
}

async function pruneArtifacts() {
  try {
    const entries = await fs.readdir(ROOT, { withFileTypes: true });
    const cutoff = Date.now() - RETENTION_HOURS * 3600_000;
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      const p = path.join(ROOT, e.name);
      const st = await fs.stat(p).catch(() => null);
      if (st && st.mtimeMs < cutoff) await fs.rm(p, { recursive: true, force: true });
    }
  } catch {}
}

// ── Detecção de package manager e scripts ───────────────────────────────────
async function readPkg(dir) {
  try {
    return JSON.parse(await fs.readFile(path.join(dir, "package.json"), "utf8"));
  } catch {
    return null;
  }
}
async function detectPm(dir, pkg) {
  const has = async (f) => !!(await fs.stat(path.join(dir, f)).catch(() => null));
  if (pkg?.packageManager) {
    const name = String(pkg.packageManager).split("@")[0];
    if (["npm", "pnpm", "yarn", "bun"].includes(name)) return name;
  }
  if (await has("bun.lockb")) return "bun";
  if (await has("pnpm-lock.yaml")) return "pnpm";
  if (await has("yarn.lock")) return "yarn";
  return "npm";
}
const installArgs = (pm) => (pm === "npm" ? ["install", "--no-audit", "--no-fund"] : ["install"]);
const runArgs = (pm, script) => (pm === "npm" ? ["run", script] : ["run", script]);

// ── Diagnósticos estruturados ───────────────────────────────────────────────
function parseDiagnostics(text) {
  const out = [];
  const re = /([^\s(]+)\((\d+),(\d+)\):\s*(error|warning)\s+(TS\d+):\s*(.+)/g;
  let m;
  while ((m = re.exec(text)) && out.length < 100) {
    out.push({ file: m[1], line: Number(m[2]), column: Number(m[3]), severity: m[4], code: m[5], message: m[6] });
  }
  return out;
}

const entry = (status, r = {}) => ({
  status,
  durationMs: r.durationMs ?? 0,
  exitCode: r.exitCode ?? null,
  command: r.command,
  logs: `${r.stdout || ""}\n${r.stderr || ""}`.trim().slice(-8000),
  diagnostics: r.diagnostics || [],
});

// ── Runtime + health + smoke ────────────────────────────────────────────────
async function probe(url, timeoutMs = 4000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  const start = Date.now();
  try {
    const res = await fetch(url, { signal: ctrl.signal, redirect: "manual" });
    const body = await res.text().catch(() => "");
    return { ok: res.status < 500, status: res.status, ms: Date.now() - start, body: body.slice(0, 2000) };
  } catch (e) {
    return { ok: false, status: null, ms: Date.now() - start, body: String(e.message) };
  } finally {
    clearTimeout(t);
  }
}

async function startRuntime(dir, pkg, pm, port) {
  const script = pkg?.scripts?.start ? "start" : pkg?.scripts?.preview ? "preview" : null;
  if (!script) return { child: null, error: "sem script start/preview no package.json" };
  const child = spawn(pm, [...runArgs(pm, script), ...(pm === "npm" ? ["--"] : []), "--port", String(port)], {
    cwd: dir,
    env: sandboxEnv({ PORT: String(port), HOST: "127.0.0.1", NODE_ENV: "production" }),
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  return { child, error: null };
}

function smokeTargets(contract) {
  const routes = (contract?.routes || []).map((r) => r.path).filter((p) => typeof p === "string" && !p.includes("$") && !p.includes(":"));
  const unique = Array.from(new Set(["/", ...routes])).slice(0, 12);
  return unique;
}

// ── Execução de um job ──────────────────────────────────────────────────────
async function executeJob(job) {
  const startedAt = new Date().toISOString();
  const evidence = {
    install: entry("NOT_RUN"),
    typecheck: entry("NOT_RUN"),
    build: entry("NOT_RUN"),
    tests: entry("NOT_RUN"),
    runtime: entry("NOT_RUN"),
    health: entry("NOT_RUN"),
    smoke: entry("NOT_RUN"),
  };
  let failure = null;
  let runtimeInfo = null;
  let dir = null;
  let port = null;
  let child = null;

  const heartbeat = setInterval(() => {
    api("heartbeat", { executionId: job.executionId, workerId: WORKER_ID, status: "RUNNING", leaseSeconds: LEASE_SECONDS }).catch(() => {});
    flushEvents().catch(() => {});
  }, 30_000);

  const fail = (stage, type, r) => {
    failure = {
      failedStage: stage,
      failureType: type,
      exitCode: r?.exitCode ?? null,
      stdout: (r?.stdout || "").slice(-8000),
      stderr: (r?.stderr || "").slice(-8000),
      stackTrace: r?.stack || "",
      diagnostics: r?.diagnostics || [],
    };
  };

  try {
    dir = await createWorkspace(job.executionId);
    await materialize(dir, job.files || []);
    const pkg = await readPkg(dir);
    if (!pkg) {
      fail("install", "CONFIG_ERROR", { stderr: "package.json ausente no projeto gerado" });
      evidence.install = entry("FAIL", { stderr: "package.json ausente" });
      throw new Error("CONFIG_ERROR");
    }
    const pm = await detectPm(dir, pkg);

    // INSTALL
    await emit(job, "install", "INSTALL_STARTED", "info", pm);
    const ins = await run(pm, installArgs(pm), { cwd: dir, timeoutMs: 300_000 });
    evidence.install = entry(ins.exitCode === 0 ? "PASS" : "FAIL", ins);
    await emit(job, "install", "INSTALL_COMPLETED", ins.exitCode === 0 ? "info" : "error", `exit=${ins.exitCode}`);
    if (ins.exitCode !== 0) {
      fail("install", "INSTALL_FAILED", ins);
      throw new Error("INSTALL_FAILED");
    }

    // TYPECHECK
    await emit(job, "typecheck", "TYPECHECK_STARTED", "info", "");
    const tcCmd = pkg.scripts?.typecheck ? [pm, runArgs(pm, "typecheck")] : ["npx", ["tsc", "--noEmit"]];
    const tc = await run(tcCmd[0], tcCmd[1], { cwd: dir, timeoutMs: 180_000 });
    tc.diagnostics = parseDiagnostics(`${tc.stdout}\n${tc.stderr}`);
    evidence.typecheck = entry(tc.exitCode === 0 ? "PASS" : "FAIL", tc);
    await emit(job, "typecheck", "TYPECHECK_COMPLETED", tc.exitCode === 0 ? "info" : "error", `exit=${tc.exitCode}`);
    if (tc.exitCode !== 0) {
      fail("typecheck", "TYPECHECK_FAILED", tc);
      throw new Error("TYPECHECK_FAILED");
    }

    // BUILD (somente exit code 0 aprova)
    await emit(job, "build", "BUILD_STARTED", "info", "");
    if (!pkg.scripts?.build) {
      fail("build", "CONFIG_ERROR", { stderr: "Missing script: build" });
      evidence.build = entry("FAIL", { stderr: "Missing script: build" });
      throw new Error("BUILD_FAILED");
    }
    const build = await run(pm, runArgs(pm, "build"), { cwd: dir, timeoutMs: 420_000 });
    evidence.build = entry(build.exitCode === 0 ? "PASS" : "FAIL", build);
    await emit(job, "build", "BUILD_COMPLETED", build.exitCode === 0 ? "info" : "error", `exit=${build.exitCode}`);
    if (build.exitCode !== 0) {
      fail("build", "BUILD_FAILED", build);
      throw new Error("BUILD_FAILED");
    }

    // TESTS
    if (pkg.scripts?.test) {
      await emit(job, "test", "TEST_STARTED", "info", "");
      const t = await run(pm, runArgs(pm, "test"), { cwd: dir, timeoutMs: 300_000 });
      evidence.tests = entry(t.exitCode === 0 ? "PASS" : "FAIL", t);
      await emit(job, "test", "TEST_COMPLETED", t.exitCode === 0 ? "info" : "error", `exit=${t.exitCode}`);
      if (t.exitCode !== 0) {
        fail("test", "TEST_FAILED", t);
        throw new Error("TEST_FAILED");
      }
    } else {
      evidence.tests = entry("SKIPPED", { stdout: "sem script test no projeto gerado" });
    }

    // RUNTIME
    port = await allocatePort();
    const started = await startRuntime(dir, pkg, pm, port);
    child = started.child;
    if (!child) {
      evidence.runtime = entry("FAIL", { stderr: started.error });
      fail("runtime", "RUNTIME_FAILED", { stderr: started.error });
      throw new Error("RUNTIME_FAILED");
    }
    let runtimeLogs = "";
    child.stdout.on("data", (d) => (runtimeLogs += d.toString().slice(0, 4000)));
    child.stderr.on("data", (d) => (runtimeLogs += d.toString().slice(0, 4000)));
    await emit(job, "runtime", "RUNTIME_STARTED", "info", `pid=${child.pid} port=${port}`);

    const base = `http://127.0.0.1:${port}`;
    let health = { ok: false, status: null, ms: 0, body: "" };
    const readinessDeadline = Date.now() + 90_000;
    while (Date.now() < readinessDeadline) {
      health = await probe(base + "/");
      if (health.ok) break;
      if (child.exitCode !== null) break;
      await new Promise((r) => setTimeout(r, 1500));
    }
    const alive = child.exitCode === null;
    evidence.runtime = entry(alive ? "PASS" : "FAIL", { stdout: runtimeLogs.slice(-8000), exitCode: child.exitCode });
    runtimeInfo = { url: base, port, pid: child.pid, status: alive ? (health.ok ? "RUNNING" : "UNHEALTHY") : "CRASHED" };
    if (!alive) {
      fail("runtime", "RUNTIME_CRASHED", { stderr: runtimeLogs.slice(-8000) });
      throw new Error("RUNTIME_CRASHED");
    }

    // HEALTH
    evidence.health = entry(health.ok ? "PASS" : "FAIL", {
      stdout: `GET / status=${health.status} ms=${health.ms}`,
      exitCode: health.ok ? 0 : 1,
    });
    await emit(job, "health", "HEALTH_CHECK", health.ok ? "info" : "error", `status=${health.status} ms=${health.ms}`);
    if (!health.ok) {
      fail("health", "HEALTH_FAILED", { stderr: `status=${health.status}` });
      throw new Error("HEALTH_FAILED");
    }

    // SMOKE (rotas reais do contrato)
    const targets = smokeTargets(job.contract);
    const checks = [];
    for (const t of targets) {
      const r = await probe(base + t);
      checks.push({ target: t, status: r.status, ok: r.ok, ms: r.ms });
    }
    const smokeOk = checks.length > 0 && checks.every((c) => c.ok);
    evidence.smoke = entry(smokeOk ? "PASS" : "FAIL", {
      stdout: JSON.stringify(checks),
      exitCode: smokeOk ? 0 : 1,
    });
    await emit(job, "smoke", "SMOKE_TEST", smokeOk ? "info" : "error", JSON.stringify(checks).slice(0, 2000));
    if (!smokeOk) {
      fail("smoke", "SMOKE_FAILED", { stderr: JSON.stringify(checks.filter((c) => !c.ok)) });
      throw new Error("SMOKE_FAILED");
    }
  } catch (e) {
    if (!failure) fail("execution", "WORKER_ERROR", { stderr: e.message, stack: e.stack });
  } finally {
    clearInterval(heartbeat);
    if (child) {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {}
      await emit(job, "runtime", "RUNTIME_STOPPED", "info", "");
    }
    if (port) releasePort(port);
    if (dir) await destroyWorkspace(dir, true);
  }

  const status = failure ? "FAILED" : "SUCCEEDED";
  const report = {
    executionId: job.executionId,
    traceId: job.traceId,
    workerId: WORKER_ID,
    status,
    evidence,
    runtime: runtimeInfo,
    failure,
    artifacts: [],
    startedAt,
    finishedAt: new Date().toISOString(),
  };
  await emit(job, "execution", "EXECUTION_COMPLETED", status === "SUCCEEDED" ? "info" : "error", status);
  await flushEvents();
  await api("result", report).catch((e) => console.error("falha ao enviar resultado:", e.message));
  return report;
}

// ── Loop principal ──────────────────────────────────────────────────────────
let stopping = false;
process.on("SIGTERM", () => (stopping = true));
process.on("SIGINT", () => (stopping = true));

async function main() {
  console.log(`Nexora Execution Worker ${WORKER_ID} → ${CONTROL_PLANE}`);
  await fs.mkdir(ROOT, { recursive: true }).catch(() => {});
  while (!stopping) {
    try {
      await pruneArtifacts();
      const { job } = await api("claim", { workerId: WORKER_ID, leaseSeconds: LEASE_SECONDS });
      if (!job) {
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }
      await executeJob(job);
    } catch (e) {
      console.error("loop:", e.message);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
  console.log("worker encerrado");
}

main();
