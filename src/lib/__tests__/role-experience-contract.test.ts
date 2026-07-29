import { describe, it, expect } from "vitest";
import {
  auditRoleExperienceManifests,
  type RoleExperienceManifest,
  type RoleClassification,
} from "../role-experience-engine.server";

// Manifesto mínimo válido para o contrato de identidade (grupos vazios = sem findings de trace)
function manifest(role: string, classification: RoleClassification): RoleExperienceManifest {
  const slug = role.toLowerCase().replace(/\s+/g, "-");
  return {
    role,
    slug,
    signature: `sig-${slug}`,
    classification,
    dashboard: { origin: "md", justification: "ok" } as never,
    navigation: [{ label: role, route: `/${slug}/home`, icon: "x", origin: "md", justification: "ok" } as never],
    menus: [],
    pages: [],
    kpis: [],
    widgets: [],
    quickActions: [],
    cards: [],
    home: { route: `/${slug}/home-${slug}`, intent: `mission-${slug}`, origin: "md", justification: "ok" } as never,
    shortcuts: [],
    flows: [],
    onboarding: { steps: [], origin: "md", justification: "ok" } as never,
    emptyStates: [],
    notifications: [],
    contextualHelp: [],
    journey: [],
    layout: { shell: "a", density: "b", origin: "md", justification: "ok" } as never,
  };
}

const md = (roles: string[]) => ({ users: { profiles: roles } }) as never;

describe("contrato Role Experience ↔ Manifests", () => {
  it("sistema sem owner/admin: apenas declarados", () => {
    const a = auditRoleExperienceManifests([manifest("Coach", "declared"), manifest("Atleta", "declared")], md(["Coach", "Atleta"]));
    expect(a.findings).toEqual([]);
    expect(a.ok).toBe(true);
  });

  it("sistema com owner interno", () => {
    const a = auditRoleExperienceManifests(
      [manifest("Coach", "declared"), manifest("owner", "system")],
      md(["Coach"]),
    );
    expect(a.ok).toBe(true);
  });

  it("sistema com admin interno", () => {
    const a = auditRoleExperienceManifests(
      [manifest("Aluno", "declared"), manifest("admin", "system")],
      md(["Aluno"]),
    );
    expect(a.ok).toBe(true);
  });

  it("owner + admin internos coexistem com declarados", () => {
    const a = auditRoleExperienceManifests(
      [manifest("Coach", "declared"), manifest("Atleta", "declared"), manifest("owner", "system"), manifest("admin", "system")],
      md(["Coach", "Atleta"]),
    );
    expect(a.ok).toBe(true);
  });

  it("perfis personalizados declarados são cobertos", () => {
    const roles = ["Recepcionista", "Nutricionista", "Gestor Financeiro"];
    const a = auditRoleExperienceManifests(roles.map((r) => manifest(r, "declared")), md(roles));
    expect(a.ok).toBe(true);
  });

  it("perfil declarado ausente é bloqueado", () => {
    const a = auditRoleExperienceManifests([manifest("owner", "system")], md(["Coach"]));
    expect(a.ok).toBe(false);
    expect(a.findings.some((f) => f.id === "ROLE_EXPERIENCE_MISSING")).toBe(true);
  });

  it("manifesto duplicado é bloqueado", () => {
    const a = auditRoleExperienceManifests([manifest("Coach", "declared"), manifest("Coach", "declared")], md(["Coach"]));
    expect(a.findings.some((f) => f.id === "ROLE_EXPERIENCE_DUPLICATE_MANIFEST")).toBe(true);
    expect(a.ok).toBe(false);
  });

  it("manifesto órfão declarado é bloqueado", () => {
    const a = auditRoleExperienceManifests([manifest("Coach", "declared"), manifest("Fantasma", "declared")], md(["Coach"]));
    expect(a.findings.some((f) => f.id === "ROLE_EXPERIENCE_ORPHAN_MANIFEST")).toBe(true);
  });

  it("perfil interno inválido é bloqueado", () => {
    const a = auditRoleExperienceManifests([manifest("Coach", "declared"), manifest("Robo", "system")], md(["Coach"]));
    expect(a.findings.some((f) => f.id === "ROLE_EXPERIENCE_INTERNAL_INVALID")).toBe(true);
  });

  it("perfil declarado classificado como interno é bloqueado", () => {
    const a = auditRoleExperienceManifests([manifest("Coach", "system")], md(["Coach"]));
    expect(a.findings.some((f) => f.id === "ROLE_EXPERIENCE_DECLARED_MISCLASSIFIED")).toBe(true);
  });
});
