/**
 * ROLE EXPERIENCE — RENDER/MATERIALIZATION AUDIT.
 *
 * Auditoria bloqueante que valida se o RoleExperienceManifest deixou de ser
 * inerte e chegou até a materialização (blueprint pages + navegação
 * namespaced por perfil).
 *
 * Checks:
 *  - ROLE_EXPERIENCE_NOT_MATERIALIZED — manifests existem, mas nenhuma
 *    página `${roleSlug}/...` foi criada pelo UI Composer.
 *  - ROLE_EXPERIENCE_NOT_RENDERED — perfil sem qualquer página no blueprint.
 *  - ROLE_EXPERIENCE_RENDER_FALLBACK — projeto SaaS sem manifestos (só é
 *    tolerado como compatibilidade legada).
 *  - ROLE_EXPERIENCE_WRONG_ROLE — página `${roleSlug}/...` sem meta.role
 *    correspondente ao slug (mistura de experiências).
 */
import type { SystemSpec } from "./system-spec.server";
import type { Blueprint, BlueprintPage } from "./system-blueprint.server";
import type { RoleExperienceManifest } from "./role-experience-engine.server";

export type RoleExperienceRenderFinding = {
  id:
    | "ROLE_EXPERIENCE_NOT_MATERIALIZED"
    | "ROLE_EXPERIENCE_NOT_RENDERED"
    | "ROLE_EXPERIENCE_RENDER_FALLBACK"
    | "ROLE_EXPERIENCE_WRONG_ROLE";
  severity: "critical" | "high" | "medium";
  role?: string;
  message: string;
};

export type RoleExperienceRenderAudit = {
  ok: boolean;
  legacy: boolean;
  findings: RoleExperienceRenderFinding[];
  roles: string[];
};

const norm = (s: string) => (s || "").toLowerCase().replace(/^\/+|\/+$/g, "");

export function auditRoleExperienceRender(spec: SystemSpec): RoleExperienceRenderAudit {
  const findings: RoleExperienceRenderFinding[] = [];
  const manifests = (spec as unknown as { roleExperiences?: RoleExperienceManifest[] }).roleExperiences ?? [];
  const blueprint = (spec as unknown as { blueprint?: Blueprint }).blueprint;
  const pages: BlueprintPage[] = blueprint?.pages ?? [];
  const roles = manifests.map((m) => m.role);

  if (!manifests.length) {
    findings.push({
      id: "ROLE_EXPERIENCE_RENDER_FALLBACK",
      severity: "high",
      message: "Projeto sem RoleExperienceManifest. Fallback FrontendManifest permitido apenas para projetos legados.",
    });
    return { ok: false, legacy: true, findings, roles };
  }

  for (const m of manifests) {
    const roleSlug = m.slug || "role";
    const rolePages = pages.filter((p) => norm(p.slug).startsWith(`${roleSlug}/`));
    if (!rolePages.length) {
      findings.push({
        id: "ROLE_EXPERIENCE_NOT_MATERIALIZED",
        severity: "critical",
        role: m.role,
        message: `Perfil "${m.role}" não possui páginas namespaced (/${roleSlug}/*) no blueprint materializado.`,
      });
      continue;
    }
    const dash = rolePages.find((p) => (p.type || "").toLowerCase() === "dashboard");
    if (!dash) {
      findings.push({
        id: "ROLE_EXPERIENCE_NOT_RENDERED",
        severity: "critical",
        role: m.role,
        message: `Perfil "${m.role}" sem dashboard próprio materializado.`,
      });
    }
    for (const p of rolePages) {
      const metaRole = (p.meta as { role?: string } | undefined)?.role;
      if (!metaRole || metaRole.toLowerCase() !== m.role.toLowerCase()) {
        findings.push({
          id: "ROLE_EXPERIENCE_WRONG_ROLE",
          severity: "high",
          role: m.role,
          message: `Página "${p.slug}" pertence ao namespace /${roleSlug} mas meta.role=${metaRole ?? "∅"}.`,
        });
        break;
      }
    }
  }

  const ok = findings.length === 0;
  return { ok, legacy: false, findings, roles };
}
