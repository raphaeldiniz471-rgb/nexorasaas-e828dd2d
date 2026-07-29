import { describe, it, expect } from "vitest";
import {
  resolveRoleModuleAccess,
  permissionsForModule,
  normalizePermissionVerbs,
  classifyRole,
} from "./role-module-authority.server";
import type { MasterDocument } from "./master-document.server";

const MODULES = [
  "Dashboard", "Financeiro", "Usuários", "Relatórios", "Configurações", "Integrações",
  "Alunos", "Treinos", "Agenda", "Avaliações", "Check-in", "Matrículas", "Perfil", "Pagamentos",
];

function md(profiles: string[], permissions: Record<string, string[]>): MasterDocument {
  return {
    identity: { name: "Test", niche: "academia" },
    users: { profiles, permissions, logins: [], loginFeatures: [], authByRole: {} },
    features: { modules: MODULES, custom: null },
  } as unknown as MasterDocument;
}

const ALL = ["Visualizar", "Cadastrar", "Editar", "Excluir", "Aprovar"];
const RW = ["Visualizar", "Cadastrar", "Editar"];

const modulesOf = (a: ReturnType<typeof resolveRoleModuleAccess>, role: string) =>
  (a.byRole[role]?.grants ?? []).map((g) => g.module).sort();

describe("normalizePermissionVerbs", () => {
  it("mapeia verbos do MD para CRUD e sempre inclui leitura quando há operação", () => {
    expect(normalizePermissionVerbs(["Cadastrar"])).toEqual(["read", "create"]);
    expect(normalizePermissionVerbs(ALL)).toEqual(["read", "create", "update", "delete", "approve"]);
  });
  it("perfil sem permissões não gera verbos fantasmas", () => {
    expect(normalizePermissionVerbs([])).toEqual([]);
    expect(normalizePermissionVerbs(undefined)).toEqual([]);
  });
});

describe("classifyRole", () => {
  it("classifica autoridade a partir do nome do perfil", () => {
    expect(classifyRole("Administrador Geral").authority).toBe("governance");
    expect(classifyRole("Gerente").authority).toBe("management");
    expect(classifyRole("Professor").authority).toBe("specialist");
    expect(classifyRole("Recepcionista").authority).toBe("operations");
    expect(classifyRole("Aluno").authority).toBe("self_service");
  });
});

describe("resolveRoleModuleAccess", () => {
  it("dois perfis totalmente diferentes recebem módulos distintos", () => {
    const a = resolveRoleModuleAccess(
      md(["Administrador Geral", "Aluno"], { "Administrador Geral": ALL, Aluno: ["Visualizar"] }),
      MODULES,
    );
    const admin = modulesOf(a, "Administrador Geral");
    const aluno = modulesOf(a, "Aluno");
    expect(admin.length).toBeGreaterThan(0);
    expect(aluno.length).toBeGreaterThan(0);
    expect(admin.join()).not.toEqual(aluno.join());
    expect(aluno).not.toContain("Usuários");
    expect(aluno).not.toContain("Configurações");
  });

  it("cinco perfis produzem conjuntos de módulos únicos", () => {
    const profiles = ["Administrador Geral", "Gerente", "Professor", "Recepcionista", "Aluno"];
    const perms = Object.fromEntries(profiles.map((p) => [p, p === "Aluno" ? ["Visualizar"] : RW]));
    const a = resolveRoleModuleAccess(md(profiles, perms), MODULES);
    const sets = profiles.map((p) => modulesOf(a, p).join("|"));
    expect(new Set(sets).size).toBe(profiles.length);
  });

  it("perfil sem permissões declaradas não recebe nenhum módulo", () => {
    const a = resolveRoleModuleAccess(
      md(["Administrador Geral", "Estagiário"], { "Administrador Geral": ALL, "Estagiário": [] }),
      MODULES,
    );
    expect(modulesOf(a, "Estagiário")).toEqual([]);
    expect(a.byRole["Estagiário"].declared).toEqual([]);
  });

  it("perfil somente leitura recebe apenas read", () => {
    const a = resolveRoleModuleAccess(
      md(["Auditor Externo"], { "Auditor Externo": ["Visualizar"] }),
      MODULES,
    );
    for (const g of a.byRole["Auditor Externo"].grants) expect(g.permissions).toEqual(["read"]);
  });

  it("perfil administrador concentra governança", () => {
    const a = resolveRoleModuleAccess(md(["Administrador Geral"], { "Administrador Geral": ALL }), MODULES);
    const mods = modulesOf(a, "Administrador Geral");
    expect(mods).toContain("Usuários");
    expect(mods).toContain("Configurações");
  });

  it("perfil personalizado deriva módulos dos próprios termos", () => {
    const a = resolveRoleModuleAccess(
      md(["Coordenador de Matrículas"], { "Coordenador de Matrículas": RW }),
      MODULES,
    );
    expect(modulesOf(a, "Coordenador de Matrículas")).toContain("Matrículas");
  });

  it("módulos opcionais sem perfil afim ganham um responsável de maior autoridade", () => {
    const mods = [...MODULES, "Blockchain Ledger"];
    const a = resolveRoleModuleAccess(
      md(["Administrador Geral", "Aluno"], { "Administrador Geral": ALL, Aluno: ["Visualizar"] }),
      mods,
    );
    const owners = a.roles.filter((r) => r.grants.some((g) => g.module === "Blockchain Ledger"));
    expect(owners).toHaveLength(1);
    expect(owners[0].authority).toBe("governance");
  });

  it("permissionsForModule nunca retorna chaves fantasmas", () => {
    const a = resolveRoleModuleAccess(
      md(["Administrador Geral", "Aluno", "Estagiário"], {
        "Administrador Geral": ALL, Aluno: ["Visualizar"], "Estagiário": [],
      }),
      MODULES,
    );
    for (const m of MODULES) {
      const p = permissionsForModule(a, m);
      expect(p["Estagiário"]).toBeUndefined();
      for (const [, list] of Object.entries(p)) {
        expect(Array.isArray(list)).toBe(true);
        expect(list.length).toBeGreaterThan(0);
      }
    }
  });

  it("perfis-base adicionais herdam verbos da governança declarada", () => {
    const a = resolveRoleModuleAccess(
      md(["Administrador Geral"], { "Administrador Geral": ALL }),
      MODULES,
      ["owner"],
    );
    expect(a.byRole["owner"].declared.length).toBeGreaterThan(0);
  });
});

describe("cobertura de perfis (nenhum dashboard vazio)", () => {
  const PAIRS: Array<[string, string, string[]]> = [
    ["Administrador", "Usuário Final", MODULES],
    ["Professor", "Aluno", MODULES],
    ["Médico", "Paciente", ["Dashboard", "Agenda", "Prontuário", "Pacientes", "Financeiro", "Relatórios", "Perfil", "Pagamentos"]],
    ["Coach", "Atleta", ["Dashboard", "Treinos", "Avaliações", "Agenda", "Check-in", "Financeiro", "Usuários", "Relatórios"]],
    ["Vendedor", "Cliente", ["Dashboard", "CRM", "Propostas", "Clientes", "Pagamentos", "Relatórios", "Perfil"]],
    ["Curador de Acervo", "Visitante Assinante", ["Dashboard", "Acervo", "Agenda", "Assinaturas", "Relatórios", "Perfil"]],
  ];

  for (const [a, b, mods] of PAIRS) {
    it(`${a} + ${b} terminam com módulos e permissões`, () => {
      const access = resolveRoleModuleAccess(md([a, b], { [a]: ALL, [b]: RW }), mods);
      for (const role of [a, b]) {
        const grants = access.byRole[role].grants;
        expect(grants.length, `${role} sem módulos`).toBeGreaterThan(0);
        for (const g of grants) expect(g.permissions.length).toBeGreaterThan(0);
      }
      expect(modulesOf(access, a).join()).not.toEqual(modulesOf(access, b).join());
    });
  }

  it("fallback não concentra todos os módulos em um único perfil", () => {
    const access = resolveRoleModuleAccess(
      md(["Administrador Geral", "Recepcionista", "Aluno"], {
        "Administrador Geral": ALL, Recepcionista: RW, Aluno: ["Visualizar"],
      }),
      MODULES,
    );
    const admin = modulesOf(access, "Administrador Geral");
    expect(admin.length).toBeLessThan(MODULES.length);
    expect(modulesOf(access, "Recepcionista").length).toBeGreaterThan(0);
    expect(modulesOf(access, "Aluno").length).toBeGreaterThan(0);
  });
});
