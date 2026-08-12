/**
 * B6.5 — Business Runtime Authority: regressão das três violações
 * corrigidas (adapter fora do Runtime, leitura ilegal do manifesto e
 * mutação direta de estado).
 *
 * O gate oficial usa `import.meta.glob` (só disponível sob Vite). Aqui a
 * varredura é feita via `fs` com AS MESMAS regex do gate, garantindo que
 * o resultado seja idêntico ao do pipeline.
 */
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

const ROOT = join((import.meta.dirname ?? import.meta.dir), "..", "..", "..");
const SRC = join(ROOT, "src");

const ADAPTER_FILE = "src/lib/business-logic/event-engine.ts";
const ADAPTER_CALLER_WHITELIST = new Set([
  "src/lib/business-logic/event-engine.ts",
  "src/lib/business-logic.functions.ts",
  "src/lib/business-runtime-authority-gate.server.ts",
]);

const ADAPTER_CALL = /\bruntimeExecuteEntityLifecycle\s*\(/;
const ADAPTER_MANIFEST_READ = /\bfrom\s*\(\s*["']saas_entity_defs["']\s*\)/;
const OBJ_STATE_MUT =
  /\bstatus\s*:\s*["'](active|paid|approved|rejected|pending|cancell?ed|completed|failed|processing|inactive|confirmed|draft|published|archived)["']/i;
const RAW_WHITELIST_FILES = new Set([
  "src/lib/business-rules-engine.server.ts",
  "src/lib/business-rule-execution-engine.server.ts",
  "src/lib/executable-rule-projections.server.ts",
  "src/lib/executable-rule-single-source-gate.server.ts",
  "src/lib/saas-pipeline.server.ts",
  "src/lib/living-project-engine.server.ts",
  "src/lib/nexora-orchestrator.server.ts",
  "src/lib/business-runtime-engine.server.ts",
  "src/lib/business-runtime-authority-gate.server.ts",
  "src/lib/master-architecture-audit.server.ts",
  "src/lib/database-single-source-gate.server.ts",
  "src/lib/database-engine.server.ts",
  "src/lib/dashboard-intelligence.server.ts",
  "src/lib/role-experience-engine.server.ts",
  "src/lib/frontend-engine.server.ts",
  "src/lib/frontend-single-source-gate.server.ts",
  "src/lib/ai-orchestration-engine.server.ts",
  "src/lib/ui-composer.server.ts",
  "src/lib/orchestrator-state-machine.ts",
  "src/lib/niche-library.server.ts",
  "src/lib/niche-library-extended.server.ts",
  "src/lib/niche-library-auditor.ts",
]);
const PLATFORM_INFRA_WHITELIST = new Set([
  "src/routes/api/public/webhooks/mp.ts",
  "src/routes/api/public/hooks/creative-jobs-reaper.ts",
  "src/routes/api/public/hooks/brain-architecture-manager.ts",
  "src/components/ai-builder/system-render-engine.tsx",
  "src/lib/adaptive-prompt-engine.server.ts",
  "src/lib/brain-reasoning.server.ts",
]);

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(p)) out.push(p.slice(ROOT.length + 1));
  }
  return out;
}

function sources(): Array<{ file: string; src: string }> {
  return walk(SRC)
    .filter(
      (f) =>
        !f.includes("routeTree.gen") &&
        !f.includes("integrations/supabase/types") &&
        !f.includes("/__tests__/") &&
        !f.endsWith(".test.ts") &&
        !f.endsWith(".test.tsx"),
    )
    .map((file) => ({ file, src: readFileSync(join(ROOT, file), "utf8") }));
}

const FILES = sources();

describe("Business Runtime Authority — Adapter", () => {
  it("nenhum arquivo invoca o Adapter fora do host autorizado", async () => {
    const offenders = FILES.filter(
      ({ file, src }) => ADAPTER_CALL.test(src) && !ADAPTER_CALLER_WHITELIST.has(file),
    ).map((f) => f.file);
    expect(offenders).toEqual([]);
  });

  it("detecta invocação ilegal em código sintético (gate ativo)", async () => {
    const fake = `await runtimeExecuteEntityLifecycle(runtime, input);`;
    expect(ADAPTER_CALL.test(fake)).toBe(true);
  });
});

describe("Business Runtime Authority — Manifest", () => {
  it("o Adapter não acessa saas_entity_defs diretamente", async () => {
    const adapter = FILES.find((f) => f.file === ADAPTER_FILE);
    expect(adapter).toBeDefined();
    expect(ADAPTER_MANIFEST_READ.test(adapter!.src)).toBe(false);
  });

  it("o Adapter usa a camada oficial de projeção do Runtime", async () => {
    const adapter = FILES.find((f) => f.file === ADAPTER_FILE)!;
    expect(adapter.src).toContain("persistEntityDefProjection");
    expect(adapter.src).toContain("readKpiProjection");
  });
});

describe("Business Runtime Authority — State", () => {
  it("nenhuma mutação literal de estado fora do Runtime", async () => {
    const offenders = FILES.filter(({ file, src }) => {
      if (file === ADAPTER_FILE) return false;
      if (RAW_WHITELIST_FILES.has(file) || PLATFORM_INFRA_WHITELIST.has(file)) return false;
      if (!/["']saas_records["']/.test(src)) return false;
      return OBJ_STATE_MUT.test(src);
    }).map((f) => f.file);
    expect(offenders).toEqual([]);
  });

  it("detecta mutação literal em código sintético (gate ativo)", async () => {
    expect(OBJ_STATE_MUT.test(`await db.insert({ status: "approved" })`)).toBe(true);
  });
});

describe("Business Runtime Authority — fluxo autorizado", () => {
  it("event-engine continua persistindo trilha e consultando a decisão", async () => {
    const adapter = FILES.find((f) => f.file === ADAPTER_FILE)!;
    expect(adapter.src).toContain("decision.sideEffects");
    expect(adapter.src).toContain("persistPlatformTrace");
  });
});
