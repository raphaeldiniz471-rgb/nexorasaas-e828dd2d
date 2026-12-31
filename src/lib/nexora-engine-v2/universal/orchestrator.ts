import type { ProjectContract } from "./project-contract";
import { resolveArtDirection } from "./art-direction";
import { compileGenerativeInterface } from "./generative-compiler";
import { inspectVisualIntegrity } from "./visual-inspector";

export type LaneExecutionResult = {
  laneId: "backend" | "frontend" | "media" | "join_audit";
  ok: boolean;
  durationMs: number;
  artifacts: Record<string, string>;
  issues: string[];
};
export type OrchestratorOutput = {
  version: "nexora.orchestration.v1";
  contract: ProjectContract;
  totalDurationMs: number;
  lanes: { backend: LaneExecutionResult; frontend: LaneExecutionResult; media: LaneExecutionResult; joinAudit: LaneExecutionResult };
  files: Record<string, string>;
  barrierPassed: boolean;
  issues: string[];
};
export type RunOrchestrationInput = { contract: ProjectContract; projectId?: string; now?: () => number };

const identifier = (value: string, fallback: string): string => {
  const safe = String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 48);
  return /^[a-z_][a-z0-9_]*$/.test(safe) ? safe : fallback;
};
const sqlType = (type: string): string => {
  switch (String(type).toLowerCase()) {
    case "number": case "money": case "decimal": return "numeric";
    case "boolean": case "bool": return "boolean";
    case "date": return "date";
    case "datetime": case "timestamp": return "timestamptz";
    case "integer": case "int": return "integer";
    default: return "text";
  }
};
const tsType = (type: string): string => ["number", "money", "decimal", "integer", "int"].includes(String(type).toLowerCase()) ? "number"
  : ["boolean", "bool"].includes(String(type).toLowerCase()) ? "boolean" : "string";

/**
 * Builds a deterministic file bundle from the shared contract. This is a synchronous
 * planning/compilation pass; it does not start workers, execute SQL, or claim runtime parallelism.
 */
export function runParallelOrchestrator(input: RunOrchestrationInput): OrchestratorOutput {
  const clock = input.now ?? (() => Date.now());
  const startedAt = clock();
  const { contract } = input;
  const issues: string[] = [];
  const backendIssues: string[] = [];
  const frontendIssues: string[] = [];
  const mediaIssues: string[] = [];

  const backendStart = clock();
  const statements: string[] = [];
  const typeDefinitions: string[] = [];
  for (const [index, entity] of contract.backend.entities.entries()) {
    const table = "sx_" + identifier(entity.slug, "entity_" + index);
    const seen = new Set(["id", "user_id", "created_at"]);
    const columns = [
      "  id uuid primary key default gen_random_uuid()",
      "  user_id uuid not null references auth.users(id) on delete cascade",
      "  created_at timestamptz not null default now()",
    ];
    const properties = ["  id: string;", "  user_id: string;", "  created_at: string;"];
    for (const [fieldIndex, field] of entity.fields.entries()) {
      const name = identifier(field.name, "field_" + fieldIndex);
      if (seen.has(name)) {
        backendIssues.push("DUPLICATE_OR_RESERVED_FIELD:" + table + "." + name);
        continue;
      }
      seen.add(name);
      columns.push("  " + name + " " + sqlType(field.type) + (field.required ? " not null" : ""));
      properties.push("  " + name + (field.required ? "" : "?") + ": " + tsType(field.type) + ";");
    }
    statements.push(
      "create table if not exists public." + table + " (\n" + columns.join(",\n") + "\n);",
      "alter table public." + table + " enable row level security;",
      "do $$ begin\n  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = '" + table + "' and policyname = '" + table + "_owner_access') then\n    create policy " + table + "_owner_access on public." + table + " for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());\n  end if;\nend $$;"
    );
    const typeName = identifier(entity.label, "Entity" + index).replace(/(^|_)([a-z])/g, (_m, _p, c: string) => c.toUpperCase());
    typeDefinitions.push("export interface " + typeName + "Record {\n" + properties.join("\n") + "\n}");
  }
  const backendArtifacts = {
    "data/schema.sql": statements.join("\n\n"),
    "data/types.ts": typeDefinitions.join("\n\n"),
  };
  const backendDuration = Math.max(0, clock() - backendStart);

  const frontendStart = clock();
  const bg = contract.palette.bg ?? (contract.palette.mode === "dark" ? "#111110" : "#FFFFFF");
  const fg = contract.palette.fg ?? (contract.palette.mode === "dark" ? "#EDEDEC" : "#1F1E1C");
  const primary = contract.palette.primary ?? "#1F1E1C";
  const accent = contract.palette.accent ?? primary;
  const artDirection = resolveArtDirection(contract);
  const generativeUi = compileGenerativeInterface(contract, artDirection);
  const frontendArtifacts = {
    "styles/tokens.css": ":root {\n  --nu-bg: " + bg + ";\n  --nu-fg: " + fg + ";\n  --nu-primary: " + primary + ";\n  --nu-accent: " + accent + ";\n}",
    ...generativeUi,
    "ui/DemoMode.tsx": "import React, { createContext, useContext, useState } from \"react\";\nexport const DemoModeContext = createContext<{ enabled: boolean; toggle: () => void }>({ enabled: false, toggle: () => undefined });\nexport const useDemoMode = () => useContext(DemoModeContext);\nexport function DemoModeProvider({ children }: { children: React.ReactNode }) {\n  const [enabled, setEnabled] = useState(false);\n  return <DemoModeContext.Provider value={{ enabled, toggle: () => setEnabled(value => !value) }}>{children}</DemoModeContext.Provider>;\n}",
  };
  const frontendDuration = Math.max(0, clock() - frontendStart);

  const mediaStart = clock();
  const mediaArtifacts = {
    "media/manifest.json": JSON.stringify({
      version: "nexora.media.v1",
      brand: contract.brand,
      userImageCount: contract.media.userImageCount,
      forbidFakeAvatars: true,
      assets: contract.media.neededAssets,
    }, null, 2),
  };
  const mediaDuration = Math.max(0, clock() - mediaStart);

  const joinStart = clock();
  const files = { ...backendArtifacts, ...frontendArtifacts, ...mediaArtifacts };
  if (!files["styles/tokens.css"]) issues.push("TOKENS_MISSING");
  if (!files["media/manifest.json"]) issues.push("MEDIA_MANIFEST_MISSING");
  if (contract.backend.entities.length && !files["data/schema.sql"]) issues.push("SCHEMA_MISSING");
  if (/\binsert\s+into\b/i.test(files["data/schema.sql"])) issues.push("FORBIDDEN_DEMO_ROWS_IN_DATABASE");
  if (contract.backend.security.noDemoRowsInDatabase !== true) issues.push("DEMO_DATABASE_POLICY_NOT_DECLARED");
  if (contract.backend.entities.length && !/enable row level security/i.test(files["data/schema.sql"])) issues.push("RLS_MISSING");
  if (contract.backend.entities.length && !/auth\.uid\(\)/i.test(files["data/schema.sql"])) issues.push("OWNER_POLICY_MISSING");
  const visualCheck = inspectVisualIntegrity(files, contract);
  if (!visualCheck.ok) issues.push(...visualCheck.issues);
  const joinAudit = { laneId: "join_audit" as const, ok: issues.length === 0, durationMs: Math.max(0, clock() - joinStart), artifacts: {}, issues: [...issues] };
  const barrierPassed = joinAudit.ok && backendIssues.length === 0 && frontendIssues.length === 0 && mediaIssues.length === 0;
  const totalDurationMs = Math.max(0, clock() - startedAt);
  return {
    version: "nexora.orchestration.v1", contract, totalDurationMs,
    lanes: {
      backend: { laneId: "backend", ok: backendIssues.length === 0, durationMs: backendDuration, artifacts: backendArtifacts, issues: backendIssues },
      frontend: { laneId: "frontend", ok: frontendIssues.length === 0, durationMs: frontendDuration, artifacts: frontendArtifacts, issues: frontendIssues },
      media: { laneId: "media", ok: mediaIssues.length === 0, durationMs: mediaDuration, artifacts: mediaArtifacts, issues: mediaIssues },
      joinAudit,
    },
    files, barrierPassed, issues: [...backendIssues, ...frontendIssues, ...mediaIssues, ...issues],
  };
}
