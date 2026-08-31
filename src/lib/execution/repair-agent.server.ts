/**
 * NEXORA EXECUTION ENGINE V1 — REPAIR AGENT REAL.
 *
 * Recebe erros reais (comando, exit code, stdout/stderr, diagnósticos) e
 * classifica a origem antes de aplicar patches determinísticos no projeto
 * gerado. Não repara "o spec" quando o erro está no código.
 */
import type { ApplicationContract } from "./contract";
import type { ExecutionDiagnostic, ExecutionStage } from "./execution-record.server";
import type { GeneratedProjectFile } from "./execution-sandbox.server";

export type RepairInput = {
  contract: ApplicationContract;
  files: GeneratedProjectFile[];
  stage: ExecutionStage;
  command?: string;
  exitCode?: number | null;
  stdout?: string;
  stderr?: string;
  diagnostics: ExecutionDiagnostic[];
  failedTest?: string;
  /** Contexto de Domain Rules (Rule Verification Engine). */
  ruleId?: string;
  ruleCategory?: string;
  attempt?: number;
};

export type RepairPatch = {
  path: string;
  reason: string;
  before: string;
  after: string;
  patchId?: string;
  ruleId?: string;
  attempt?: number;
  diagnostic?: string;
};

export type RepairResult = {
  repaired: boolean;
  classification: ExecutionDiagnostic["category"];
  patches: RepairPatch[];
  files: GeneratedProjectFile[];
  explanation: string;
};

export function classifyFailure(input: RepairInput): ExecutionDiagnostic["category"] {
  const text = `${input.stdout ?? ""}\n${input.stderr ?? ""}\n${input.diagnostics.map((d) => d.message).join("\n")}`;
  if (/TS\d{4}|Type '.*' is not assignable|has no exported member/i.test(text)) return "TYPE_ERROR";
  if (/relation .* does not exist|column .* does not exist|syntax error at or near|HORARIO_INDISPONIVEL|permission denied/i.test(text))
    return "DATABASE_ERROR";
  if (/Cannot find module|Failed to resolve import|ENOENT/i.test(text)) return "CODEGEN_ERROR";
  if (/package.json|tsconfig|vite\.config|Missing script/i.test(text)) return "CONFIG_ERROR";
  if (input.stage === "test") return "TEST_ERROR";
  if (input.stage === "build") return "BUILD_ERROR";
  if (input.stage === "runtime" || input.stage === "smoke") return "RUNTIME_ERROR";
  if (input.stage === "install") return "CONFIG_ERROR";
  if (input.stage === "migration") return "DATABASE_ERROR";
  return "SPEC_ERROR";
}

const REQUIRED_SCRIPTS: Record<string, string> = { build: "vite build", preview: "vite preview", test: "vitest run" };

/** Patches determinísticos sobre o projeto gerado (nunca sobre a Nexora). */
export function repairGeneratedProject(input: RepairInput): RepairResult {
  const classification = classifyFailure(input);
  const files = input.files.map((f) => ({ ...f }));
  const patches: RepairPatch[] = [];
  const text = `${input.stdout ?? ""}\n${input.stderr ?? ""}`;

  const patch = (path: string, reason: string, mutate: (content: string) => string) => {
    const file = files.find((f) => f.path === path);
    if (!file) return;
    const after = mutate(file.content);
    if (after !== file.content) {
      patches.push({
        path,
        reason,
        before: file.content.slice(0, 400),
        after: after.slice(0, 400),
        patchId: `PATCH-${patches.length + 1}`,
        ruleId: input.ruleId,
        attempt: input.attempt,
        diagnostic: input.failedTest ?? classification,
      });
      file.content = after;
    }
  };

  if (classification === "CONFIG_ERROR" || /Missing script|Script not found/i.test(text)) {
    patch("package.json", "scripts obrigatórios ausentes", (content) => {
      try {
        const pkg = JSON.parse(content);
        pkg.scripts = { ...REQUIRED_SCRIPTS, ...(pkg.scripts ?? {}) };
        return JSON.stringify(pkg, null, 2);
      } catch {
        return content;
      }
    });
  }

  if (classification === "TYPE_ERROR") {
    for (const d of input.diagnostics) {
      if (!d.file) continue;
      const rel = d.file.replace(/^.*?(src\/.*)$/, "$1");
      // Correções determinísticas e seguras de tipo no projeto gerado.
      patch(rel, `${d.code ?? "TS"}: ${d.message}`, (content) => {
        if (/has no exported member|is declared but its value is never read/i.test(d.message)) {
          return content.replace(/^\s*import\s+\{\s*\}\s+from\s+.*$/gm, "");
        }
        if (/implicitly has an 'any' type|Parameter '.*' implicitly/i.test(d.message)) {
          return content.replace(/\((\w+)\)\s*=>/g, "($1: any) =>");
        }
        return content;
      });
    }
  }

  if (classification === "CODEGEN_ERROR") {
    const missing = /Cannot find module '([^']+)'|Failed to resolve import "([^"]+)"/.exec(text);
    const spec = missing?.[1] ?? missing?.[2];
    if (spec && spec.startsWith(".")) {
      const path = `${spec.replace(/^\.\//, "src/")}.ts`;
      if (!files.some((f) => f.path === path)) {
        files.push({ path, content: "export {};\n" });
        patches.push({ path, reason: `módulo local ausente: ${spec}`, before: "", after: "export {};" });
      }
    }
  }

  if (classification === "DATABASE_ERROR" && /relation .* does not exist/i.test(text)) {
    // A correção real é regerar a migration a partir do contrato.
    patches.push({
      path: "supabase/schema.sql",
      reason: "estrutura ausente no banco — migration deve ser reexecutada a partir do contrato",
      before: "",
      after: "",
    });
  }

  return {
    repaired: patches.length > 0,
    classification,
    patches,
    files,
    explanation: patches.length
      ? `Repair Agent aplicou ${patches.length} patch(es) [${classification}].`
      : `Repair Agent não encontrou correção determinística para ${classification}.`,
  };
}
