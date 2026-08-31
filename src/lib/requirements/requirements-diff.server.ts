/**
 * NEXORA — REQUIREMENTS DIFF & REGENERAÇÃO INCREMENTAL.
 * Compara duas versões do contrato para permitir edição iterativa sem
 * regenerar o aplicativo inteiro.
 */
import type { RequirementsContract } from "./contract";

export type DiffKind = "ADDED" | "REMOVED" | "CHANGED" | "UNCHANGED";
export type DiffEntry = { kind: DiffKind; area: "entity" | "field" | "state" | "workflow" | "rule" | "screen" | "api" | "integration" | "role"; id: string; detail?: string };

export type RequirementsDiff = {
  entries: DiffEntry[];
  added: string[];
  removed: string[];
  changed: string[];
  unchanged: string[];
  impact: {
    affectedEntities: string[];
    affectedApis: string[];
    affectedScreens: string[];
    affectedTests: string[];
    requiresMigration: boolean;
    incremental: boolean;
  };
};

const key = <T,>(arr: T[], f: (x: T) => string) => new Map(arr.map((x) => [f(x), x]));

export function diffRequirements(before: RequirementsContract, after: RequirementsContract): RequirementsDiff {
  const entries: DiffEntry[] = [];

  const be = key(before.entities, (e) => e.name);
  const ae = key(after.entities, (e) => e.name);
  for (const [name, e] of ae) {
    const prev = be.get(name);
    if (!prev) entries.push({ kind: "ADDED", area: "entity", id: name });
    else {
      const pf = prev.fields.map((f) => `${f.name}:${f.type}`).sort().join(",");
      const nf = e.fields.map((f) => `${f.name}:${f.type}`).sort().join(",");
      const pl = prev.lifecycle.join(">");
      const nl = e.lifecycle.join(">");
      if (pf !== nf) entries.push({ kind: "CHANGED", area: "field", id: name, detail: "campos alterados" });
      if (pl !== nl) entries.push({ kind: "CHANGED", area: "state", id: name, detail: `${pl || "sem ciclo"} → ${nl || "sem ciclo"}` });
      if (pf === nf && pl === nl) entries.push({ kind: "UNCHANGED", area: "entity", id: name });
    }
  }
  for (const name of be.keys()) if (!ae.has(name)) entries.push({ kind: "REMOVED", area: "entity", id: name });

  const compare = <T,>(area: DiffEntry["area"], b: T[], a: T[], f: (x: T) => string) => {
    const bk = key(b, f);
    const ak = key(a, f);
    for (const id of ak.keys()) if (!bk.has(id)) entries.push({ kind: "ADDED", area, id });
    for (const id of bk.keys()) if (!ak.has(id)) entries.push({ kind: "REMOVED", area, id });
  };
  compare("workflow", before.workflows, after.workflows, (w) => w.name);
  compare("rule", before.businessRules, after.businessRules, (r) => r.description);
  compare("screen", before.screens, after.screens, (s) => s.route);
  compare("api", before.apiRequirements, after.apiRequirements, (a) => `${a.method} ${a.path}`);
  compare("integration", before.integrations, after.integrations, (i) => i.provider);
  compare("role", before.roles, after.roles, (r) => r.role);

  const added = entries.filter((e) => e.kind === "ADDED").map((e) => `${e.area}:${e.id}`);
  const removed = entries.filter((e) => e.kind === "REMOVED").map((e) => `${e.area}:${e.id}`);
  const changed = entries.filter((e) => e.kind === "CHANGED").map((e) => `${e.area}:${e.id}`);
  const unchanged = entries.filter((e) => e.kind === "UNCHANGED").map((e) => `${e.area}:${e.id}`);

  const affectedEntities = [...new Set(entries.filter((e) => e.kind !== "UNCHANGED" && (e.area === "entity" || e.area === "field" || e.area === "state")).map((e) => e.id))];
  const affectedApis = after.apiRequirements.filter((a) => affectedEntities.some((n) => a.path.includes(n.replace(/_/g, "-")))).map((a) => `${a.method} ${a.path}`);
  const affectedScreens = after.screens.filter((s) => s.dataSources.some((d) => affectedEntities.includes(d))).map((s) => s.route);

  return {
    entries,
    added,
    removed,
    changed,
    unchanged,
    impact: {
      affectedEntities,
      affectedApis,
      affectedScreens,
      affectedTests: affectedEntities.flatMap((e) => [`crud:${e}`, `isolation:${e}`]),
      requiresMigration: entries.some((e) => e.kind !== "UNCHANGED" && (e.area === "entity" || e.area === "field")),
      incremental: affectedEntities.length > 0 && affectedEntities.length < Math.max(1, after.entities.length),
    },
  };
}
