import { describe, it, expect } from "vitest";
import {
  buildRoleHomeBlueprint,
  ensureUniqueHomeSlugs,
  auditRoleHomeIsolation,
  resolveRoleMission,
  buildRoleHomeBlocks,
  type RoleHome,
} from "./role-home-engine.server";
import { classifyRole } from "./role-module-authority.server";

function homesFor(roles: string[]) {
  const entries = ensureUniqueHomeSlugs(
    roles.map((role) => ({
      role,
      roleSlug: role.toLowerCase().replace(/\s+/g, "-"),
      blueprint: buildRoleHomeBlueprint({
        role,
        roleSlug: role.toLowerCase().replace(/\s+/g, "-"),
        authority: classifyRole(role).authority,
        businessName: "Negócio",
        niche: "teste",
      }),
    })),
  );
  return entries.map((e) => ({
    role: e.role,
    slug: e.roleSlug,
    home: {
      ...e.blueprint,
      cards: [],
      widgets: [],
      kpis: [],
      shortcuts: [],
      notifications: [],
      ...buildRoleHomeBlocks({ role: e.role, blueprint: e.blueprint, verbs: ["read"], modules: ["Agenda"] }),
    } as RoleHome,
  }));
}

const PAIRS: Array<[string, string]> = [
  ["Administrador", "Funcionário"],
  ["Médico", "Paciente"],
  ["Professor", "Aluno"],
  ["Coach", "Atleta"],
  ["Vendedor", "Cliente"],
  ["Curador de Acervo", "Analista de Provisionamento"],
];

describe("role home engine", () => {
  it.each(PAIRS)("%s e %s possuem Homes totalmente distintas", (a, b) => {
    const [ha, hb] = homesFor([a, b]);
    expect(ha.home.route).not.toBe(hb.home.route);
    expect(ha.home.slug).not.toBe(hb.home.slug);
    expect(ha.home.objective).not.toBe(hb.home.objective);
    expect(ha.home.ctaPrimary).not.toBe(hb.home.ctaPrimary);
    expect(ha.home.panel).not.toBe(hb.home.panel);
    expect(auditRoleHomeIsolation([ha, hb])).toEqual([]);
  });

  it("perfis com a mesma autoridade e mesmos módulos não compartilham Home", () => {
    const homes = homesFor(["Recepcionista", "Atendente de Suporte", "Estoquista"]);
    expect(auditRoleHomeIsolation(homes)).toEqual([]);
    expect(new Set(homes.map((h) => h.home.route)).size).toBe(3);
  });

  it("missão reflete o objetivo do papel, não os módulos", () => {
    expect(resolveRoleMission("Atleta", "self_service").focus).toContain("treino de hoje");
    expect(resolveRoleMission("Corretor", "specialist").focus).toContain("leads");
  });

  it("detecta Home compartilhada", () => {
    const [a, b] = homesFor(["Coach", "Atleta"]);
    const clone = { ...b, home: { ...a.home } };
    expect(auditRoleHomeIsolation([a, clone]).length).toBeGreaterThan(0);
  });

  it("Home possui blocos próprios de atividade, próximos passos e recomendações", () => {
    const [h] = homesFor(["Médico"]);
    expect(h.home.recentActivity.items.length).toBeGreaterThan(0);
    expect(h.home.nextSteps.items.length).toBeGreaterThan(0);
    expect(h.home.recommendations.items.length).toBeGreaterThan(0);
  });
});
