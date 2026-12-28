/**
 * NEXORA EXECUTION ENGINE V1 — EXECUTION SANDBOX.
 *
 * Executa o projeto gerado em workspace isolado (filesystem próprio, processo
 * próprio, timeout, sem secrets da Nexora). Quando o runtime hospedeiro não
 * permite processos (Cloudflare Worker), o sandbox declara
 * UNSUPPORTED_ENVIRONMENT — nunca SUCCESS.
 */
import type { ExecutionDiagnostic } from "./execution-record.server";

export type SandboxCapability = { available: boolean; reason: string };

export type CommandResult = {
  command: string;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  durationMs: number;
  timedOut: boolean;
  unsupported: boolean;
};

export type GeneratedProjectFile = { path: string; content: string };

const TIMEOUTS = { install: 180_000, typecheck: 120_000, build: 240_000, test: 180_000, default: 60_000 };

let capabilityCache: SandboxCapability | null = null;

export async function sandboxCapability(): Promise<SandboxCapability> {
  if (capabilityCache) return capabilityCache;
  try {
    const cp: any = await import(/* @vite-ignore */ "node:child_process");
    const fs: any = await import(/* @vite-ignore */ "node:fs/promises");
    const ok = typeof cp?.spawn === "function" && typeof fs?.mkdtemp === "function";
    capabilityCache = ok
      ? { available: true, reason: "processos e filesystem disponíveis" }
      : { available: false, reason: "child_process/fs indisponíveis neste runtime" };
  } catch (e) {
    capabilityCache = { available: false, reason: `runtime sem execução de processos: ${(e as Error).message}` };
  }
  return capabilityCache;
}

export class ExecutionSandbox {
  readonly executionId: string;
  readonly applicationId: string;
  private root: string | null = null;

  constructor(input: { executionId: string; applicationId: string }) {
    this.executionId = input.executionId;
    this.applicationId = input.applicationId;
  }

  get workspace(): string | null {
    return this.root;
  }

  async createWorkspace(): Promise<string | null> {
    const cap = await sandboxCapability();
    if (!cap.available) return null;
    const fs: any = await import(/* @vite-ignore */ "node:fs/promises");
    const os: any = await import(/* @vite-ignore */ "node:os");
    const path: any = await import(/* @vite-ignore */ "node:path");
    this.root = await fs.mkdtemp(path.join(os.tmpdir(), `nexora-app-${this.applicationId.slice(0, 12)}-`));
    return this.root;
  }

  async writeGeneratedFiles(files: GeneratedProjectFile[]): Promise<number> {
    if (!this.root) return 0;
    const fs: any = await import(/* @vite-ignore */ "node:fs/promises");
    const path: any = await import(/* @vite-ignore */ "node:path");
    let written = 0;
    for (const file of files) {
      // Isolamento de filesystem: nada escapa do workspace.
      const target = path.resolve(this.root, file.path.replace(/^[/\\]+/, ""));
      if (!target.startsWith(path.resolve(this.root))) continue;
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, file.content, "utf8");
      written++;
    }
    return written;
  }

  async readFile(relPath: string): Promise<string | null> {
    if (!this.root) return null;
    const fs: any = await import(/* @vite-ignore */ "node:fs/promises");
    const path: any = await import(/* @vite-ignore */ "node:path");
    try {
      return await fs.readFile(path.join(this.root, relPath), "utf8");
    } catch {
      return null;
    }
  }

  /** Execução real de comando, isolada, com timeout e ambiente mínimo. */
  async run(command: string, args: string[], timeoutMs = TIMEOUTS.default): Promise<CommandResult> {
    const started = Date.now();
    const cap = await sandboxCapability();
    const printable = [command, ...args].join(" ");
    if (!cap.available || !this.root) {
      return { command: printable, exitCode: null, stdout: "", stderr: cap.reason, durationMs: 0, timedOut: false, unsupported: true };
    }
    const cp: any = await import(/* @vite-ignore */ "node:child_process");
    return await new Promise<CommandResult>((resolve) => {
      const child = cp.spawn(command, args, {
        cwd: this.root!,
        // Nunca expor secrets da Nexora para o aplicativo gerado.
        env: { PATH: process.env["PATH"] ?? "", HOME: this.root!, CI: "1", NODE_ENV: "production" },
        stdio: ["ignore", "pipe", "pipe"],
      });
      let stdout = "";
      let stderr = "";
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill("SIGKILL");
        } catch {
          /* ignore */
        }
      }, timeoutMs);
      child.stdout?.on("data", (d: any) => (stdout += String(d)).slice(0, 0));
      child.stderr?.on("data", (d: any) => (stderr += String(d)).slice(0, 0));
      child.on("error", (err: any) => {
        clearTimeout(timer);
        resolve({ command: printable, exitCode: null, stdout, stderr: `${stderr}\n${err?.message ?? err}`, durationMs: Date.now() - started, timedOut, unsupported: false });
      });
      child.on("close", (code: number | null) => {
        clearTimeout(timer);
        resolve({ command: printable, exitCode: code, stdout, stderr, durationMs: Date.now() - started, timedOut, unsupported: false });
      });
    });
  }

  packageManager(): { bin: string; installArgs: string[] } {
    return { bin: "bun", installArgs: ["install", "--no-save"] };
  }

  installDependencies() {
    const pm = this.packageManager();
    return this.run(pm.bin, pm.installArgs, TIMEOUTS.install);
  }

  typecheck() {
    return this.run("bunx", ["tsc", "--noEmit", "--pretty", "false"], TIMEOUTS.typecheck);
  }

  build() {
    return this.run("bun", ["run", "build"], TIMEOUTS.build);
  }

  runTests() {
    return this.run("bun", ["test"], TIMEOUTS.test);
  }

  async cleanup(): Promise<void> {
    if (!this.root) return;
    try {
      const fs: any = await import(/* @vite-ignore */ "node:fs/promises");
      await fs.rm(this.root, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
    this.root = null;
  }

  destroy() {
    return this.cleanup();
  }
}

/** tsc/vite → diagnósticos estruturados. */
export function parseDiagnostics(output: string, fallback: ExecutionDiagnostic["category"]): ExecutionDiagnostic[] {
  const out: ExecutionDiagnostic[] = [];
  const re = /^(.+?)\((\d+),(\d+)\):\s+error\s+(TS\d+):\s+(.+)$/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(output))) {
    out.push({ file: m[1]!, line: Number(m[2]), column: Number(m[3]), code: m[4]!, message: m[5]!, category: "TYPE_ERROR" });
  }
  if (!out.length) {
    const line = output.split("\n").find((l) => /error|failed|cannot|not found/i.test(l));
    if (line) out.push({ message: line.trim().slice(0, 500), category: fallback });
  }
  return out;
}
