/**
 * NEXORA — FASE 3 · blocos 64-68
 * Collaboration · Team Brain · Permission Brain · Audit Logs · Activity Timeline.
 *
 * Reaproveita `teams`/`team_members` e `audit_logs` já existentes; permissões
 * por projeto ficam em `project_permissions` com checagem de propriedade.
 */
import type { Db } from "./types";

export const PROJECT_ROLES = ["owner", "admin", "developer", "designer", "editor", "viewer"] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

export const RESOURCES = ["project", "environment", "publish", "domain", "database", "integration", "billing"] as const;
export type Resource = (typeof RESOURCES)[number];

/** 66 — Matriz determinística de permissões por papel. */
const MATRIX: Record<ProjectRole, Partial<Record<Resource, Array<"read" | "write" | "delete">>>> = {
  owner: { project: ["read", "write", "delete"], environment: ["read", "write"], publish: ["read", "write"], domain: ["read", "write", "delete"], database: ["read", "write"], integration: ["read", "write", "delete"], billing: ["read", "write"] },
  admin: { project: ["read", "write"], environment: ["read", "write"], publish: ["read", "write"], domain: ["read", "write"], database: ["read", "write"], integration: ["read", "write"], billing: ["read"] },
  developer: { project: ["read", "write"], environment: ["read", "write"], publish: ["read"], domain: ["read"], database: ["read", "write"], integration: ["read"] },
  designer: { project: ["read", "write"], environment: ["read"], publish: ["read"], domain: ["read"], integration: ["read"] },
  editor: { project: ["read", "write"], environment: ["read"], publish: ["read"] },
  viewer: { project: ["read"], environment: ["read"], publish: ["read"], domain: ["read"], database: ["read"], integration: ["read"] },
};

export function permissionsFor(role: ProjectRole) {
  return MATRIX[role] ?? MATRIX.viewer;
}

async function isProjectOwner(db: Db, projectId: string, userId: string) {
  const { data } = await db.from("ai_builder_projects").select("user_id").eq("id", projectId).maybeSingle();
  return data?.user_id === userId;
}

/** 66 — PERMISSION BRAIN: decisão granular com evidência de origem. */
export async function can(db: Db, userId: string, projectId: string, resource: Resource, action: "read" | "write" | "delete") {
  if (await isProjectOwner(db, projectId, userId)) return { allowed: true, role: "owner" as ProjectRole, reason: "dono do projeto" };
  const { data } = await db.from("project_permissions").select("role,scopes").eq("project_id", projectId).eq("member_id", userId).maybeSingle();
  if (!data) return { allowed: false, role: null, reason: "sem vínculo com o projeto" };
  const role = data.role as ProjectRole;
  const scopes = (data.scopes ?? {}) as Record<string, string[]>;
  const granted = scopes[resource] ?? permissionsFor(role)[resource] ?? [];
  return { allowed: granted.includes(action), role, reason: granted.includes(action) ? `papel ${role}` : `papel ${role} não permite ${action} em ${resource}` };
}

export async function grantProjectAccess(db: Db, ownerId: string, input: { projectId: string; memberId: string; role: ProjectRole; scopes?: Record<string, string[]> }) {
  if (!PROJECT_ROLES.includes(input.role)) throw new Error("INVALID_ROLE");
  if (!(await isProjectOwner(db, input.projectId, ownerId))) throw new Error("FORBIDDEN: apenas o dono concede acesso");

  const { data: existing } = await db.from("project_permissions").select("id").eq("project_id", input.projectId).eq("member_id", input.memberId).maybeSingle();
  const payload = { project_id: input.projectId, owner_id: ownerId, member_id: input.memberId, role: input.role, scopes: input.scopes ?? {} };
  const q = existing
    ? db.from("project_permissions").update(payload).eq("id", existing.id)
    : db.from("project_permissions").insert(payload);
  const { data, error } = await q.select("*").single();
  if (error) throw new Error(error.message);

  await recordAudit(db, ownerId, { entity: "project_permission", entityId: input.projectId, action: existing ? "permission_updated" : "permission_granted", after: payload });
  await recordActivity(db, ownerId, { projectId: input.projectId, event: "acesso concedido", area: "collaboration", detail: { memberId: input.memberId, role: input.role } });
  return data;
}

export async function revokeProjectAccess(db: Db, ownerId: string, projectId: string, memberId: string) {
  if (!(await isProjectOwner(db, projectId, ownerId))) throw new Error("FORBIDDEN: apenas o dono revoga acesso");
  await db.from("project_permissions").delete().eq("project_id", projectId).eq("member_id", memberId);
  await recordAudit(db, ownerId, { entity: "project_permission", entityId: projectId, action: "permission_revoked", before: { memberId } });
  return { revoked: true };
}

export async function listProjectAccess(db: Db, projectId: string) {
  const { data } = await db.from("project_permissions").select("id,member_id,role,scopes,created_at").eq("project_id", projectId);
  return data ?? [];
}

/** 65 — TEAM BRAIN: usa as tabelas `teams`/`team_members` já existentes. */
export async function listTeams(db: Db, userId: string) {
  const { data: owned } = await db.from("teams").select("id,name,owner_id,created_at").eq("owner_id", userId);
  const { data: memberships } = await db.from("team_members").select("team_id,role,created_at").eq("user_id", userId);
  const teamIds = [...new Set([...(owned ?? []).map((t: any) => t.id), ...(memberships ?? []).map((m: any) => m.team_id)])];
  const { data: members } = teamIds.length
    ? await db.from("team_members").select("team_id,user_id,role").in("team_id", teamIds)
    : { data: [] as any[] };
  return (owned ?? []).map((t: any) => ({
    ...t,
    role: "owner" as ProjectRole,
    members: (members ?? []).filter((m: any) => m.team_id === t.id),
  })).concat(
    (memberships ?? [])
      .filter((m: any) => !(owned ?? []).some((t: any) => t.id === m.team_id))
      .map((m: any) => ({ id: m.team_id, name: null, owner_id: null, created_at: m.created_at, role: m.role as ProjectRole, members: (members ?? []).filter((x: any) => x.team_id === m.team_id) })),
  );
}

export async function createTeam(db: Db, userId: string, name: string) {
  const { data, error } = await db.from("teams").insert({ owner_id: userId, name }).select("*").single();
  if (error) throw new Error(error.message);
  await recordAudit(db, userId, { entity: "team", entityId: data.id, action: "team_created", after: { name } });
  return data;
}

export async function addTeamMember(db: Db, userId: string, teamId: string, memberId: string, role: ProjectRole) {
  const { data: team } = await db.from("teams").select("owner_id").eq("id", teamId).maybeSingle();
  if (!team || team.owner_id !== userId) throw new Error("FORBIDDEN: apenas o dono da equipe adiciona membros");
  if (!PROJECT_ROLES.includes(role)) throw new Error("INVALID_ROLE");
  const { data, error } = await db.from("team_members").insert({ team_id: teamId, user_id: memberId, role }).select("*").single();
  if (error) throw new Error(error.message);
  await recordAudit(db, userId, { entity: "team_member", entityId: teamId, action: "member_added", after: { memberId, role } });
  return data;
}

/** 64 — COLLABORATION: comentários, menções, revisão e aprovação. */
export async function addComment(db: Db, userId: string, input: { projectId: string; body: string; target?: string; parentId?: string | null; mentions?: string[] }) {
  const { data, error } = await db.from("project_comments").insert({
    user_id: userId,
    project_id: input.projectId,
    parent_id: input.parentId ?? null,
    target: input.target ?? "project",
    body: input.body,
    mentions: input.mentions ?? [],
  }).select("*").single();
  if (error) throw new Error(error.message);
  await recordActivity(db, userId, { projectId: input.projectId, event: "comentário adicionado", area: "collaboration", detail: { target: input.target ?? "project" } });
  return data;
}

export async function listComments(db: Db, projectId: string) {
  const { data } = await db.from("project_comments").select("*").eq("project_id", projectId).order("created_at", { ascending: true }).limit(500);
  return data ?? [];
}

export async function resolveComment(db: Db, userId: string, id: string, status: "open" | "approved" | "changes_requested" | "resolved") {
  const patch: Record<string, any> = { status };
  if (status === "resolved" || status === "approved") patch['resolved_at'] = new Date().toISOString();
  const { data } = await db.from("project_comments").update(patch).eq("id", id).select("*").maybeSingle();
  if (!data) throw new Error("COMMENT_NOT_FOUND: comentário inexistente ou sem permissão");
  await recordActivity(db, userId, { projectId: data.project_id, event: `revisão: ${status}`, area: "collaboration", result: status === "approved" ? "success" : "info" });
  return data;
}

/** 67 — AUDIT LOGS: reaproveita `audit_logs` (usuário, ação, recurso, resultado). */
export async function recordAudit(db: Db, userId: string, input: { entity: string; entityId?: string | null; action: string; before?: Record<string, unknown>; after?: Record<string, unknown> }) {
  await db.from("audit_logs").insert({
    user_id: userId,
    entity: input.entity,
    entity_id: input.entityId ?? null,
    action: input.action,
    before: input.before ?? {},
    after: input.after ?? {},
  });
}

export async function listAuditLogs(db: Db, userId: string, limit = 200) {
  const { data } = await db.from("audit_logs").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(limit);
  return data ?? [];
}

/** 68 — ACTIVITY TIMELINE. */
export async function recordActivity(db: Db, userId: string, input: { projectId: string; event: string; area: string; actor?: string; result?: string; detail?: Record<string, unknown> }) {
  await db.from("project_activity").insert({
    user_id: userId,
    project_id: input.projectId,
    actor: input.actor ?? "user",
    event: input.event,
    area: input.area,
    result: input.result ?? "info",
    detail: input.detail ?? {},
  });
}

/** Linha do tempo unificada: atividade + versões + testes + deploys + alertas. */
export async function buildActivityTimeline(db: Db, projectId: string, limit = 120) {
  const [activity, versions, tests, quality, alerts, domainEvents] = await Promise.all([
    db.from("project_activity").select("event,area,result,created_at,detail").eq("project_id", projectId).order("created_at", { ascending: false }).limit(limit).then((r: any) => r.data ?? []),
    db.from("ai_builder_versions").select("version_number,created_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(30).then((r: any) => r.data ?? []),
    db.from("project_test_runs").select("status,result,created_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(30).then((r: any) => r.data ?? []),
    db.from("project_quality_reports").select("score,decision,created_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(30).then((r: any) => r.data ?? []),
    db.from("project_alerts").select("title,severity,status,created_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(30).then((r: any) => r.data ?? []),
    db.from("project_domain_events").select("domain,event,status,created_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(30).then((r: any) => r.data ?? []),
  ]);

  const entries = [
    ...activity.map((a: any) => ({ at: a.created_at, area: a.area, label: a.event, result: a.result })),
    ...versions.map((v: any) => ({ at: v.created_at, area: "build", label: `versão v${v.version_number} gerada`, result: "success" })),
    ...tests.map((t: any) => {
      const passed = Number(t.result?.passed ?? (t.status === "passed" ? 1 : 0));
      const failed = Number(t.result?.failed ?? (t.status === "failed" ? 1 : 0));
      return { at: t.created_at, area: "testing", label: `testes: ${passed} ok / ${failed} falhas`, result: failed ? "error" : "success" };
    }),
    ...quality.map((q: any) => ({ at: q.created_at, area: "quality", label: `quality gate ${q.decision} (score ${q.score})`, result: q.decision === "APPROVED" ? "success" : "error" })),
    ...alerts.map((a: any) => ({ at: a.created_at, area: "alert", label: `${a.severity}: ${a.title}`, result: a.status === "resolved" ? "success" : "warning" })),
    ...domainEvents.map((d: any) => ({ at: d.created_at, area: "domain", label: `${d.domain}: ${d.event}`, result: d.status })),
  ];

  return entries.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, limit);
}

export const CollaborationBrain = {
  permissionsFor, can, grantProjectAccess, revokeProjectAccess, listProjectAccess,
  listTeams, createTeam, addTeamMember,
  addComment, listComments, resolveComment,
  recordAudit, listAuditLogs, recordActivity, buildActivityTimeline,
};
