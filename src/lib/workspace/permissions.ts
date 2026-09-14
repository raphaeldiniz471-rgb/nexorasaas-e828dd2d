/**
 * RBAC do Workspace — fonte única das capacidades por função.
 * Usado na interface (esconder/desabilitar) E no servidor (autorização real).
 */
export type WorkspaceRole = "owner" | "admin" | "editor" | "member" | "viewer";

export type WorkspaceCapability =
  | "workspace.view"
  | "workspace.update"
  | "workspace.delete"
  | "workspace.transfer"
  | "project.view"
  | "project.create"
  | "project.update"
  | "project.delete"
  | "team.view"
  | "team.manage"
  | "credits.view"
  | "credits.manage"
  | "billing.view"
  | "billing.manage"
  | "domain.manage"
  | "integration.manage"
  | "automation.manage"
  | "audit.view"
  | "knowledge.update"
  | "library.manage"
  | "client.manage"
  | "comment.create"
  | "share.manage"
  | "trash.manage"
  | "data.export";

const MATRIX: Record<WorkspaceRole, WorkspaceCapability[]> = {
  owner: [
    "workspace.view", "workspace.update", "workspace.delete", "workspace.transfer",
    "project.view", "project.create", "project.update", "project.delete",
    "team.view", "team.manage", "credits.view", "credits.manage",
    "billing.view", "billing.manage", "domain.manage", "integration.manage",
    "automation.manage", "audit.view", "knowledge.update", "library.manage",
    "client.manage", "comment.create", "share.manage", "trash.manage", "data.export",
  ],
  admin: [
    "workspace.view", "workspace.update",
    "project.view", "project.create", "project.update", "project.delete",
    "team.view", "team.manage", "credits.view", "credits.manage",
    "billing.view", "domain.manage", "integration.manage",
    "automation.manage", "audit.view", "knowledge.update", "library.manage",
    "client.manage", "comment.create", "share.manage", "trash.manage", "data.export",
  ],
  editor: [
    "workspace.view", "project.view", "project.create", "project.update",
    "team.view", "credits.view", "knowledge.update", "library.manage",
    "client.manage", "comment.create", "share.manage",
  ],
  member: [
    "workspace.view", "project.view", "project.create",
    "team.view", "credits.view", "comment.create",
  ],
  viewer: ["workspace.view", "project.view", "team.view"],
};

export function can(role: WorkspaceRole | null | undefined, cap: WorkspaceCapability): boolean {
  if (!role) return false;
  return MATRIX[role]?.includes(cap) ?? false;
}

export const ROLE_LABEL: Record<WorkspaceRole, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  editor: "Editor",
  member: "Membro",
  viewer: "Visitante",
};

export const ASSIGNABLE_ROLES: WorkspaceRole[] = ["admin", "editor", "member", "viewer"];
