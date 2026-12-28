/**
 * NEXORA — ARCHITECTURE BRAIN (bloco 4), ARCHITECTURE MAP (bloco 5)
 * e CHANGE IMPACT ANALYSIS (bloco 22).
 *
 * Analisa a arquitetura REAL do projeto antes de qualquer alteração relevante
 * e produz plano técnico + mapa estrutural + mapa de impacto.
 */
import { analyzeProjectImpact, type ImpactReport } from "../impact-analysis.server";
import type { ProjectDiff } from "../structural-diff.server";
import { loadProjectContext } from "./context-engine.server";
import { inferLayers } from "./requirements-brain.server";
import { report, type BrainReport, type Db, type Finding, type TaskLayer } from "./types";

export type ArchitectureNode = { id: string; kind: string; label: string };
export type ArchitectureEdge = { from: string; to: string; relation: string };

export type ArchitectureMap = {
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
  layers: { frontend: number; components: number; services: number; apis: number; tables: number; integrations: number };
};

/** ARCHITECTURE MAP — Frontend → Components → Services → APIs → Database → Integrations. */
export async function buildArchitectureMap(db: Db, projectId: string): Promise<BrainReport<ArchitectureMap>> {
  const snap = await loadProjectContext(db, projectId, ["project", "pages", "components", "master_document"]);
  const nodes: ArchitectureNode[] = [];
  const edges: ArchitectureEdge[] = [];
  const unavailable: string[] = [];

  for (const p of snap.pages ?? []) {
    const id = `page:${p["slug"]}`;
    nodes.push({ id, kind: "frontend", label: String(p["title"] ?? p["slug"]) });
  }

  const pageById = new Map((snap.pages ?? []).map((p) => [String(p["id"]), String(p["slug"])]));
  const compTypes = new Set<string>();
  for (const c of snap.components ?? []) {
    const type = String(c["type"] ?? "unknown");
    compTypes.add(type);
    const cid = `component:${type}`;
    const slug = pageById.get(String(c["page_id"]));
    if (slug) edges.push({ from: `page:${slug}`, to: cid, relation: "renders" });
  }
  for (const t of compTypes) nodes.push({ id: `component:${t}`, kind: "component", label: t });

  const doc = (snap.masterDocument?.["document"] as Record<string, any> | undefined) ?? undefined;
  const entities: any[] = Array.isArray(doc?.["entities"]) ? doc!["entities"] : [];
  const apis: any[] = Array.isArray(doc?.["apis"]) ? doc!["apis"] : Array.isArray(doc?.["endpoints"]) ? doc!["endpoints"] : [];
  const integrations: any[] = Array.isArray(doc?.["integrations"]) ? doc!["integrations"] : [];

  if (!doc) unavailable.push("master_document");
  if (!entities.length) unavailable.push("database");
  if (!apis.length) unavailable.push("apis");
  if (!integrations.length) unavailable.push("integrations");

  for (const e of entities) {
    const name = String(e?.name ?? e);
    nodes.push({ id: `table:${name}`, kind: "database", label: name });
    nodes.push({ id: `service:${name}`, kind: "service", label: `${name}Service` });
    edges.push({ from: `service:${name}`, to: `table:${name}`, relation: "persists" });
    edges.push({ from: `api:${name}`, to: `service:${name}`, relation: "calls" });
    nodes.push({ id: `api:${name}`, kind: "api", label: `/${name}` });
    for (const t of compTypes) {
      if (t.toLowerCase().includes(name.toLowerCase())) {
        edges.push({ from: `component:${t}`, to: `api:${name}`, relation: "consumes" });
      }
    }
  }

  for (const i of integrations) {
    const name = String(i?.name ?? i);
    nodes.push({ id: `integration:${name}`, kind: "integration", label: name });
  }

  const map: ArchitectureMap = {
    nodes,
    edges,
    layers: {
      frontend: (snap.pages ?? []).length,
      components: compTypes.size,
      services: entities.length,
      apis: entities.length + apis.length,
      tables: entities.length,
      integrations: integrations.length,
    },
  };

  return report("architecture_map", map, [], unavailable);
}

export type TechnicalPlan = {
  layersAffected: TaskLayer[];
  steps: { layer: TaskLayer; action: string }[];
  currentArchitecture: ArchitectureMap;
  risks: string[];
};

/** ARCHITECTURE BRAIN — plano técnico antes da execução. */
export async function planArchitecturalChange(
  db: Db,
  projectId: string,
  request: string,
): Promise<BrainReport<TechnicalPlan>> {
  const mapReport = await buildArchitectureMap(db, projectId);
  const layers = inferLayers(request);
  const findings: Finding[] = [];
  const risks: string[] = [];

  if (layers.includes("database")) {
    risks.push("Alteração de banco: aplicar somente migrações aditivas; nunca destrutivas automaticamente.");
    findings.push({ level: "warning", code: "DB_CHANGE", message: "Mudança tocando o banco exige revisão de dependências." });
  }
  if (layers.includes("deploy") && mapReport.data.layers.frontend === 0) {
    findings.push({ level: "error", code: "DEPLOY_WITHOUT_FRONTEND", message: "Deploy solicitado sem páginas materializadas." });
  }

  const steps = layers.map((layer) => ({
    layer,
    action:
      layer === "database"
        ? "Analisar tabelas/relações/RLS afetadas e planejar migração aditiva."
        : layer === "backend"
          ? "Ajustar serviços, regras de negócio e validações preservando contratos."
          : layer === "frontend"
            ? "Reutilizar componentes existentes antes de criar novos."
            : layer === "testing"
              ? "Validar critérios de aceitação e regressões."
              : "Publicar somente após testes aprovados.",
  }));

  return report(
    "architecture",
    { layersAffected: layers, steps, currentArchitecture: mapReport.data, risks },
    findings,
    mapReport.unavailable,
  );
}

export type ChangeImpact = ImpactReport & {
  affectedPages: string[];
  affectedComponents: string[];
  affectedTables: string[];
  affectedApis: string[];
};

/** CHANGE IMPACT ANALYSIS — mapa de impacto real antes de alterar. */
export async function analyzeChangeImpact(
  db: Db,
  projectId: string,
  input: { request: string; diffs?: ProjectDiff[] },
): Promise<BrainReport<ChangeImpact>> {
  const map = (await buildArchitectureMap(db, projectId)).data;
  const base = await analyzeProjectImpact(input.diffs ?? []);
  const q = input.request.toLowerCase();

  const match = (label: string) => q.includes(label.toLowerCase()) && label.length > 2;
  const affectedPages = map.nodes.filter((n) => n.kind === "frontend" && match(n.label)).map((n) => n.label);
  const affectedComponents = map.nodes.filter((n) => n.kind === "component" && match(n.label)).map((n) => n.label);
  const affectedTables = map.nodes.filter((n) => n.kind === "database" && match(n.label)).map((n) => n.label);
  const affectedApis = map.edges
    .filter((e) => affectedComponents.some((c) => e.from === `component:${c}`))
    .map((e) => e.to);

  const layers = inferLayers(input.request);
  const extra = layers.includes("database") ? 30 : layers.includes("backend") ? 15 : 5;
  const score = Math.min(100, base.score + extra);
  const level = score > 70 ? "CRITICAL" : score > 40 ? "HIGH" : score > 15 ? "MEDIUM" : "LOW";

  const data: ChangeImpact = {
    ...base,
    score,
    level: level as ImpactReport["level"],
    requiresRollbackCheckpoint: level === "HIGH" || level === "CRITICAL",
    affectedAreas: [...base.affectedAreas, ...affectedPages.map((p) => `page:${p}`)],
    affectedPages,
    affectedComponents,
    affectedTables,
    affectedApis,
  };

  return report("change_impact", data);
}

export const ArchitectureBrain = { buildArchitectureMap, planArchitecturalChange, analyzeChangeImpact };
