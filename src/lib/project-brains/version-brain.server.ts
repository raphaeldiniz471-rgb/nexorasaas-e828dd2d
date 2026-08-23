/**
 * NEXORA — FASE 2 · blocos 38-40 (Version Brain, Diff Engine, Rollback).
 *
 * NÃO cria novo versionamento: reutiliza `ai_builder_versions` (histórico real
 * do builder) e o `structural-diff.server` já existente.
 */
import type { Db, BrainReport } from "./types";
import { report } from "./types";
import { computeStructuralDiff, type ProjectDiff } from "../structural-diff.server";

export type ProjectVersion = {
  id: string;
  versionNumber: number;
  prompt: string | null;
  createdAt: string;
  bytes: number;
};

/** 38 — VERSION BRAIN: histórico real do projeto. */
export async function listProjectVersions(db: Db, projectId: string, limit = 50): Promise<ProjectVersion[]> {
  const { data } = await db
    .from("ai_builder_versions")
    .select("id,version_number,prompt,created_at,html")
    .eq("project_id", projectId)
    .order("version_number", { ascending: false })
    .limit(limit);
  return ((data ?? []) as any[]).map((v) => ({
    id: v.id,
    versionNumber: v.version_number,
    prompt: v.prompt ?? null,
    createdAt: v.created_at,
    bytes: (v.html as string | null)?.length ?? 0,
  }));
}

async function loadVersion(db: Db, projectId: string, versionId: string) {
  const { data } = await db
    .from("ai_builder_versions")
    .select("id,version_number,prompt,created_at,html")
    .eq("project_id", projectId)
    .eq("id", versionId)
    .maybeSingle();
  return data ?? null;
}

export type VersionDiff = {
  from: { id: string; versionNumber: number } | null;
  to: { id: string; versionNumber: number } | null;
  structural: ProjectDiff[];
  metrics: { bytesBefore: number; bytesAfter: number; delta: number; sectionsBefore: number; sectionsAfter: number };
  changes: string[];
};

const sections = (html: string) => (html.match(/<section\b|data-section=/gi) ?? []).length;

/** 39 — DIFF ENGINE: comparação real entre duas versões. */
export async function diffVersions(db: Db, projectId: string, fromId: string, toId: string): Promise<VersionDiff> {
  const [a, b] = await Promise.all([loadVersion(db, projectId, fromId), loadVersion(db, projectId, toId)]);
  if (!a || !b) throw new Error("VERSION_NOT_FOUND: versão inexistente ou fora do escopo do usuário");
  const htmlA = (a.html as string) ?? "";
  const htmlB = (b.html as string) ?? "";

  const structural = await computeStructuralDiff({ prompt: a.prompt, sections: sections(htmlA) }, { prompt: b.prompt, sections: sections(htmlB) });

  const changes: string[] = [];
  const titleA = htmlA.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const titleB = htmlB.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  if (titleA !== titleB) changes.push(`título: "${titleA ?? "—"}" → "${titleB ?? "—"}"`);
  if (sections(htmlA) !== sections(htmlB)) changes.push(`seções: ${sections(htmlA)} → ${sections(htmlB)}`);
  if (a.prompt !== b.prompt) changes.push("instrução de geração alterada");
  if (htmlA !== htmlB && !changes.length) changes.push("conteúdo/estilo alterado sem mudança estrutural");

  return {
    from: { id: a.id, versionNumber: a.version_number },
    to: { id: b.id, versionNumber: b.version_number },
    structural,
    metrics: {
      bytesBefore: htmlA.length,
      bytesAfter: htmlB.length,
      delta: htmlB.length - htmlA.length,
      sectionsBefore: sections(htmlA),
      sectionsAfter: sections(htmlB),
    },
    changes,
  };
}

export type RollbackResult = {
  ok: boolean;
  restoredVersionId: string;
  newCurrentVersionId: string | null;
  validation: { versionValid: boolean; hasHtml: boolean };
  blocked?: string;
};

/**
 * 40 — ROLLBACK: valida → registra → restaura como versão corrente.
 * Não apaga versões: apenas reaponta `current_version_id` (não destrutivo).
 */
export async function rollbackToVersion(db: Db, projectId: string, userId: string, versionId: string): Promise<RollbackResult> {
  const target = await loadVersion(db, projectId, versionId);
  const validation = { versionValid: !!target, hasHtml: !!(target?.html as string | null) };
  if (!target || !validation.hasHtml) {
    return { ok: false, restoredVersionId: versionId, newCurrentVersionId: null, validation, blocked: "VERSION_INVALID: versão sem conteúdo renderizável" };
  }

  const { error } = await db.from("ai_builder_projects").update({ current_version_id: versionId }).eq("id", projectId);
  if (error) return { ok: false, restoredVersionId: versionId, newCurrentVersionId: null, validation, blocked: error.message };

  await db.from("project_memory").insert({
    user_id: userId,
    project_id: projectId,
    category: "rollback",
    content: `Rollback para a versão v${target.version_number}`,
    metadata: { versionId, versionNumber: target.version_number, at: new Date().toISOString() },
  });

  return { ok: true, restoredVersionId: versionId, newCurrentVersionId: versionId, validation };
}

export async function versionBrainReport(db: Db, projectId: string): Promise<BrainReport<Record<string, any>>> {
  const versions = await listProjectVersions(db, projectId, 20);
  return report(
    "version",
    { versions, total: versions.length, latest: versions[0] ?? null },
    [],
    versions.length ? [] : ["projeto ainda sem versões geradas"],
  );
}

export const VersionBrain = { listProjectVersions, diffVersions, rollbackToVersion, versionBrainReport };
