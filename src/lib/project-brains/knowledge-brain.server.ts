/**
 * NEXORA — FASE 3 · blocos 55-60
 * Documentation · Decision Log · Code Intelligence · Project Search ·
 * Schema Intelligence · Dependency Brain.
 *
 * Fonte: artefatos reais do projeto (versões, páginas, componentes, runtime,
 * master document) — nada é inventado.
 */
import type { Db } from "./types";
import { loadVersionEvidence } from "./audit-brains.server";
import * as domain from "./domain-brains.server";
import { buildArchitectureMap } from "./architecture-brain.server";

export type DocSection =
  | "architecture" | "database" | "api" | "components" | "integrations" | "auth" | "rules";

export type LivingDoc = { section: DocSection; content: string; evidence: Record<string, unknown> };

const asList = (items: string[]) => (items.length ? items.map((i) => `- ${i}`).join("\n") : "- (sem dado real registrado)");

/** 55 — DOCUMENTATION BRAIN: documentação viva a partir de evidência real. */
export async function generateDocumentation(db: Db, projectId: string, userId: string): Promise<LivingDoc[]> {
  const [map, database, api, components, integrations, auth] = await Promise.all([
    buildArchitectureMap(db, projectId),
    domain.analyzeDatabase(db, projectId),
    domain.analyzeApi(db, projectId),
    domain.analyzeComponents(db, projectId),
    domain.analyzeIntegrations(db, projectId),
    domain.analyzeAuth(db, projectId),
  ]);

  const fmt = (title: string, rep: any) =>
    [
      `# ${title}`,
      "",
      "## Evidência coletada",
      asList(Object.entries(rep.data ?? {}).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v).slice(0, 300) : String(v)}`)),
      "",
      "## Achados",
      asList((rep.findings ?? []).map((f: any) => `[${f.level}] ${f.code} — ${f.message}`)),
      ...(rep.unavailable?.length ? ["", "## Não avaliado (sem dado real)", asList(rep.unavailable)] : []),
    ].join("\n");

  const docs: LivingDoc[] = [
    { section: "architecture", content: fmt("Arquitetura", { data: map, findings: [], unavailable: [] }), evidence: map as any },
    { section: "database", content: fmt("Banco de dados", database), evidence: database.data },
    { section: "api", content: fmt("APIs", api), evidence: api.data },
    { section: "components", content: fmt("Componentes", components), evidence: components.data },
    { section: "integrations", content: fmt("Integrações", integrations), evidence: integrations.data },
    { section: "auth", content: fmt("Autenticação", auth), evidence: auth.data },
  ];

  const { data: rules } = await db.from("project_requirements").select("title,objective,risk").eq("project_id", projectId).limit(200);
  docs.push({
    section: "rules",
    content: ["# Regras e requisitos", "", asList((rules ?? []).map((r: any) => `${r.title} — ${r.objective} (risco: ${r.risk})`))].join("\n"),
    evidence: { requirements: (rules ?? []).length },
  });

  for (const d of docs) {
    const { data: existing } = await db.from("project_documentation").select("id").eq("project_id", projectId).eq("section", d.section).maybeSingle();
    if (existing) {
      await db.from("project_documentation").update({ content: d.content, evidence: d.evidence, generated_from: "project-brains" }).eq("id", existing.id);
    } else {
      await db.from("project_documentation").insert({
        user_id: userId, project_id: projectId, section: d.section, content: d.content, evidence: d.evidence, generated_from: "project-brains",
      });
    }
  }
  return docs;
}

export async function readDocumentation(db: Db, projectId: string) {
  const { data } = await db.from("project_documentation").select("*").eq("project_id", projectId).order("section");
  return data ?? [];
}

/** 56 — DECISION LOG. */
export async function logDecision(db: Db, userId: string, input: {
  projectId: string; scope: string; decision: string; rationale: string;
  alternatives?: string[]; impact?: Record<string, unknown>; decidedBy?: string;
}) {
  const { data, error } = await db.from("project_decisions").insert({
    user_id: userId,
    project_id: input.projectId,
    scope: input.scope,
    decision: input.decision,
    rationale: input.rationale,
    alternatives: input.alternatives ?? [],
    impact: input.impact ?? {},
    decided_by: input.decidedBy ?? "nexora",
  }).select("*").single();
  if (error) throw new Error(error.message);
  return data;
}

export async function listDecisions(db: Db, projectId: string, limit = 100) {
  const { data } = await db.from("project_decisions").select("*").eq("project_id", projectId).order("created_at", { ascending: false }).limit(limit);
  return data ?? [];
}

export type CodeIssue = { kind: "dead_code" | "duplication" | "import" | "risky_function" | "inconsistency"; severity: "info" | "warning" | "error"; detail: string };

/** 57 — CODE INTELLIGENCE: análise estática do HTML/artefatos gerados. */
export async function analyzeGeneratedCode(db: Db, projectId: string): Promise<{ issues: CodeIssue[]; measured: boolean }> {
  const ev = await loadVersionEvidence(db, projectId);
  if (!ev.html) return { issues: [], measured: false };
  const html = ev.html;
  const issues: CodeIssue[] = [];

  const scripts = html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/gi) ?? [];
  const code = scripts.join("\n");

  const declared = [...code.matchAll(/function\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]!);
  for (const fn of new Set(declared)) {
    const uses = (code.match(new RegExp(`\\b${fn}\\b`, "g")) ?? []).length;
    if (uses <= 1 && !html.includes(`${fn}(`)) issues.push({ kind: "dead_code", severity: "info", detail: `função '${fn}' declarada e nunca chamada` });
  }

  const blocks = html.split(/<\/section>/i).map((b) => b.replace(/\s+/g, " ").trim()).filter((b) => b.length > 400);
  const seen = new Map<string, number>();
  for (const b of blocks) {
    const key = b.slice(0, 300);
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  for (const [, count] of seen) if (count > 1) issues.push({ kind: "duplication", severity: "warning", detail: `bloco de conteúdo repetido ${count}x` });

  const externals = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]!);
  for (const src of externals) {
    if (src.startsWith("http://")) issues.push({ kind: "import", severity: "error", detail: `script carregado por HTTP inseguro: ${src}` });
  }

  if (/\beval\s*\(|new Function\s*\(/.test(code)) issues.push({ kind: "risky_function", severity: "error", detail: "uso de eval/new Function no código gerado" });
  if (/document\.write\s*\(/.test(code)) issues.push({ kind: "risky_function", severity: "warning", detail: "document.write bloqueia o parser" });
  if (/innerHTML\s*=\s*[^"']*\+/.test(code)) issues.push({ kind: "risky_function", severity: "warning", detail: "innerHTML com concatenação dinâmica (risco de XSS)" });

  const langs = [...html.matchAll(/<html[^>]+lang=["']([^"']+)["']/gi)].map((m) => m[1]);
  if (new Set(langs).size > 1) issues.push({ kind: "inconsistency", severity: "warning", detail: `atributo lang inconsistente: ${[...new Set(langs)].join(", ")}` });
  if (/href=["']#["']/.test(html)) issues.push({ kind: "inconsistency", severity: "info", detail: "links âncora vazios (href=\"#\")" });

  return { issues, measured: true };
}

export type SearchHit = { kind: string; label: string; where: string; score: number; snippet?: string };

/** 58 — PROJECT SEARCH: busca semântica leve sobre artefatos reais. */
export async function searchProject(db: Db, projectId: string, query: string): Promise<{ query: string; hits: SearchHit[] }> {
  const terms = query.toLowerCase().split(/\W+/).filter((t) => t.length > 2);
  const score = (text: string) => {
    const t = text.toLowerCase();
    return terms.reduce((a, term) => a + (t.includes(term) ? 1 : 0), 0);
  };
  const hits: SearchHit[] = [];

  const [pages, components, docs, decisions, requirements, tasks, ev] = await Promise.all([
    db.from("builder_pages").select("id,name,path,content").eq("project_id", projectId).limit(200).then((r: any) => r.data ?? []),
    db.from("page_components").select("id,type,props").limit(300).then((r: any) => r.data ?? []),
    db.from("project_documentation").select("section,content").eq("project_id", projectId).then((r: any) => r.data ?? []),
    db.from("project_decisions").select("scope,decision,rationale").eq("project_id", projectId).limit(200).then((r: any) => r.data ?? []),
    db.from("project_requirements").select("title,objective").eq("project_id", projectId).limit(200).then((r: any) => r.data ?? []),
    db.from("project_tasks").select("title,layer,objective").eq("project_id", projectId).limit(300).then((r: any) => r.data ?? []),
    loadVersionEvidence(db, projectId),
  ]);

  for (const p of pages) {
    const s = score(`${p.name} ${p.path} ${JSON.stringify(p.content ?? "")}`);
    if (s) hits.push({ kind: "page", label: p.name ?? p.path, where: `builder_pages/${p.id}`, score: s });
  }
  for (const c of components) {
    const s = score(`${c.type} ${JSON.stringify(c.props ?? "")}`);
    if (s) hits.push({ kind: "component", label: c.type, where: `page_components/${c.id}`, score: s });
  }
  for (const d of docs) {
    const s = score(d.content ?? "");
    if (s) hits.push({ kind: "documentation", label: d.section, where: `project_documentation/${d.section}`, score: s, snippet: (d.content ?? "").slice(0, 200) });
  }
  for (const d of decisions) {
    const s = score(`${d.scope} ${d.decision} ${d.rationale}`);
    if (s) hits.push({ kind: "decision", label: d.decision.slice(0, 80), where: "project_decisions", score: s });
  }
  for (const r of requirements) {
    const s = score(`${r.title} ${r.objective}`);
    if (s) hits.push({ kind: "requirement", label: r.title, where: "project_requirements", score: s });
  }
  for (const t of tasks) {
    const s = score(`${t.title} ${t.layer} ${t.objective ?? ""}`);
    if (s) hits.push({ kind: "task", label: t.title, where: `project_tasks/${t.layer}`, score: s });
  }
  if (ev.html) {
    for (const term of terms) {
      const idx = ev.html.toLowerCase().indexOf(term);
      if (idx >= 0) hits.push({ kind: "render", label: term, where: "ai_builder_versions.html", score: 1, snippet: ev.html.slice(Math.max(0, idx - 60), idx + 120).replace(/\s+/g, " ") });
    }
  }

  return { query, hits: hits.sort((a, b) => b.score - a.score).slice(0, 40) };
}

/** 59 — SCHEMA INTELLIGENCE: Database → API → Service → Component → Page. */
export async function mapSchemaFlow(db: Db, projectId: string) {
  const [database, api, components] = await Promise.all([
    domain.analyzeDatabase(db, projectId),
    domain.analyzeApi(db, projectId),
    domain.analyzeComponents(db, projectId),
  ]);
  const { data: pages } = await db.from("builder_pages").select("id,name,path").eq("project_id", projectId);
  const { data: runtime } = await db.from("project_runtime_states").select("runtime_status,state").eq("project_id", projectId).maybeSingle();

  const entities: string[] = (database.data as any)?.entities?.map?.((e: any) => e.name ?? e) ?? [];
  const endpoints: string[] = (api.data as any)?.endpoints?.map?.((e: any) => e.path ?? e) ?? [];
  const comps: string[] = (components.data as any)?.types ?? [];

  const chain = entities.map((entity) => ({
    entity,
    api: endpoints.filter((e) => e.toLowerCase().includes(entity.toLowerCase())),
    service: runtime ? `runtime:${runtime.runtime_status}` : null,
    components: comps.filter((c) => c.toLowerCase().includes(entity.toLowerCase())),
    pages: (pages ?? []).filter((p: any) => `${p.name} ${p.path}`.toLowerCase().includes(entity.toLowerCase())).map((p: any) => p.path ?? p.name),
  }));

  const orphans = chain.filter((c) => !c.api.length && !c.components.length && !c.pages.length).map((c) => c.entity);
  return { chain, orphans, measured: entities.length > 0 };
}

export type DependencyIssue = { package: string; level: "info" | "warning" | "error"; detail: string };

/** 60 — DEPENDENCY BRAIN: versões, conflitos e pacotes de risco declarados. */
export async function analyzeDependencies(db: Db, projectId: string): Promise<{ total: number; issues: DependencyIssue[]; external: string[] }> {
  const ev = await loadVersionEvidence(db, projectId);
  const issues: DependencyIssue[] = [];
  const external = new Set<string>();

  if (ev.html) {
    for (const m of ev.html.matchAll(/<(?:script|link)[^>]+(?:src|href)=["'](https?:\/\/[^"']+)["']/gi)) {
      const url = m[1]!;
      try {
        const host = new URL(url).host;
        external.add(host);
        if (url.startsWith("http://")) issues.push({ package: host, level: "error", detail: `dependência carregada por HTTP inseguro (${url})` });
        if (/@latest|\/latest\//.test(url)) issues.push({ package: host, level: "warning", detail: "versão flutuante (latest) — build não reprodutível" });
      } catch { /* url inválida ignorada */ }
    }
  }

  const cdnDupes = [...external].filter((h) => /cdn|unpkg|jsdelivr/i.test(h));
  if (cdnDupes.length > 2) issues.push({ package: cdnDupes.join(", "), level: "warning", detail: `${cdnDupes.length} CDNs distintos — risco de conflito de versões` });

  return { total: external.size, issues, external: [...external] };
}

export const KnowledgeBrain = {
  generateDocumentation, readDocumentation, logDecision, listDecisions,
  analyzeGeneratedCode, searchProject, mapSchemaFlow, analyzeDependencies,
};
