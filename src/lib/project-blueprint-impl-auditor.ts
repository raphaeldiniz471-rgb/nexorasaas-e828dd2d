/**
 * Nexora — Regra 23: Blueprint como fonte única da verdade.
 * Compara o BLUEPRINT APROVADO com o PROJETO GERADO e bloqueia entrega
 * se houver páginas/módulos/entidades faltando ou itens não autorizados.
 */
import type { ProjectBlueprint } from "./project-blueprint-resolver";

export type GeneratedProject = {
  pages: string[];
  modules: string[];
  entities: string[];
  components?: string[];
};

export type BuildTraceEntry = {
  blueprintItem: string;
  kind: "page" | "module" | "entity" | "component";
  generated: string | null;
  status: "COMPLETO" | "AUSENTE" | "NAO_AUTORIZADO";
};

export type BlueprintImplAudit = {
  score: number;                  // 0–100
  status: "APPROVED" | "BLOCK_DELIVERY";
  missingPages: string[];
  missingModules: string[];
  missingEntities: string[];
  extraPages: string[];           // UNAUTHORIZED_PAGE_CREATED
  extraModules: string[];         // UNAUTHORIZED_COMPONENT_GENERATED
  extraEntities: string[];
  errors: string[];               // códigos MISSING_* / UNAUTHORIZED_*
  trace: BuildTraceEntry[];
};

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "");

function diff(expected: string[], got: string[]) {
  const g = new Set(got.map(norm));
  const e = new Set(expected.map(norm));
  return {
    missing: expected.filter((x) => !g.has(norm(x))),
    extra: got.filter((x) => !e.has(norm(x))),
  };
}

/** Compara blueprint × projeto gerado. */
export function auditBlueprintImplementation(
  bp: ProjectBlueprint,
  gen: GeneratedProject,
  qualityScore = 100,
): BlueprintImplAudit {
  const p = diff(bp.paginas, gen.pages);
  const m = diff(bp.modulos, gen.modules);
  const e = diff(bp.entidades, gen.entities);

  const errors: string[] = [];
  p.missing.forEach((x) => errors.push(`MISSING_REQUIRED_PAGE:${x}`));
  m.missing.forEach((x) => errors.push(`MISSING_REQUIRED_MODULE:${x}`));
  e.missing.forEach((x) => errors.push(`MISSING_REQUIRED_ENTITY:${x}`));
  p.extra.forEach((x) => errors.push(`UNAUTHORIZED_PAGE_CREATED:${x}`));
  m.extra.forEach((x) => errors.push(`UNAUTHORIZED_COMPONENT_GENERATED:${x}`));
  e.extra.forEach((x) => errors.push(`UNAUTHORIZED_ENTITY_CREATED:${x}`));

  const trace: BuildTraceEntry[] = [
    ...bp.paginas.map<BuildTraceEntry>((x) => ({
      blueprintItem: x, kind: "page",
      generated: p.missing.includes(x) ? null : x,
      status: p.missing.includes(x) ? "AUSENTE" : "COMPLETO",
    })),
    ...bp.modulos.map<BuildTraceEntry>((x) => ({
      blueprintItem: x, kind: "module",
      generated: m.missing.includes(x) ? null : x,
      status: m.missing.includes(x) ? "AUSENTE" : "COMPLETO",
    })),
    ...bp.entidades.map<BuildTraceEntry>((x) => ({
      blueprintItem: x, kind: "entity",
      generated: e.missing.includes(x) ? null : x,
      status: e.missing.includes(x) ? "AUSENTE" : "COMPLETO",
    })),
    ...p.extra.map<BuildTraceEntry>((x) => ({ blueprintItem: "—", kind: "page", generated: x, status: "NAO_AUTORIZADO" })),
    ...m.extra.map<BuildTraceEntry>((x) => ({ blueprintItem: "—", kind: "module", generated: x, status: "NAO_AUTORIZADO" })),
    ...e.extra.map<BuildTraceEntry>((x) => ({ blueprintItem: "—", kind: "entity", generated: x, status: "NAO_AUTORIZADO" })),
  ];

  const totalExpected = bp.paginas.length + bp.modulos.length + bp.entidades.length || 1;
  const missingCount = p.missing.length + m.missing.length + e.missing.length;
  const extraCount = p.extra.length + m.extra.length + e.extra.length;
  const consistency = Math.max(0, 100 - (missingCount / totalExpected) * 100 - extraCount * 5);
  const score = Math.round(Math.min(consistency, qualityScore));

  const missingRequiredItems = missingCount;
  const unauthorizedItems = extraCount;
  const approved = missingRequiredItems === 0 && unauthorizedItems === 0 && qualityScore >= 90;

  return {
    score,
    status: approved ? "APPROVED" : "BLOCK_DELIVERY",
    missingPages: p.missing,
    missingModules: m.missing,
    missingEntities: e.missing,
    extraPages: p.extra,
    extraModules: m.extra,
    extraEntities: e.extra,
    errors,
    trace,
  };
}

export function renderImplAudit(a: BlueprintImplAudit): string {
  const line = (t: BuildTraceEntry) =>
    `[${t.kind.toUpperCase()}] ${t.blueprintItem} → ${t.generated ?? "Ausente"} · ${t.status}`;
  return [
    "═══ AUDITORIA BLUEPRINT × PROJETO ═══",
    `Score: ${a.score}/100 · Status: ${a.status}`,
    a.errors.length ? `Erros: ${a.errors.join(" · ")}` : "Sem erros.",
    "",
    ...a.trace.map(line),
  ].join("\n");
}

export const BLUEPRINT_SOURCE_OF_TRUTH_DIRECTIVE = `═══ REGRA 23 — BLUEPRINT = FONTE ÚNICA DA VERDADE ═══
Fluxo: Classificador → resolveBlueprint → auditBlueprint → BLUEPRINT APROVADO → Gerador
→ auditBlueprintImplementation (project-blueprint-impl-auditor.ts) → Auditor de qualidade → Entrega.
O gerador é apenas construtor: não cria página/módulo/entidade fora do blueprint nem omite itens.
Aprovação exige: blueprintApproved && missingRequiredItems===0 && unauthorizedItems===0 && qualityScore>=90.
Caso contrário → BLOCK_DELIVERY → correção automática → nova auditoria.
Erros: MISSING_REQUIRED_PAGE/MODULE/ENTITY · UNAUTHORIZED_PAGE_CREATED/COMPONENT_GENERATED/ENTITY_CREATED.`;
