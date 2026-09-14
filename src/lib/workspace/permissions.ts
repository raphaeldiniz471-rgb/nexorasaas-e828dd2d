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

export const MATRIX: Record<WorkspaceRole, WorkspaceCapability[]> = {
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

export const ROLE_ORDER: WorkspaceRole[] = ["owner", "admin", "editor", "member", "viewer"];

/** Rótulos em linguagem simples para a matriz de permissões. */
export const CAPABILITY_LABEL: Record<WorkspaceCapability, string> = {
  "workspace.view": "Ver o workspace",
  "workspace.update": "Alterar configurações",
  "workspace.delete": "Excluir o workspace",
  "workspace.transfer": "Transferir a propriedade",
  "project.view": "Ver projetos",
  "project.create": "Criar projetos",
  "project.update": "Editar projetos",
  "project.delete": "Excluir projetos",
  "team.view": "Ver a equipe",
  "team.manage": "Gerenciar a equipe",
  "credits.view": "Ver créditos e consumo",
  "credits.manage": "Gerenciar créditos",
  "billing.view": "Ver assinatura",
  "billing.manage": "Alterar assinatura",
  "domain.manage": "Gerenciar domínios",
  "integration.manage": "Gerenciar integrações",
  "automation.manage": "Gerenciar automações",
  "audit.view": "Ver auditoria e segurança",
  "knowledge.update": "Editar conhecimento da IA",
  "library.manage": "Gerenciar biblioteca",
  "client.manage": "Gerenciar clientes",
  "comment.create": "Comentar",
  "share.manage": "Criar links de compartilhamento",
  "trash.manage": "Gerenciar a lixeira",
  "data.export": "Exportar dados",
};
