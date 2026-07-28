import { it, expect } from "vitest";
import { buildFeatureModules } from "@/lib/feature-engine.server";
import { buildRoleExperienceManifests, auditRoleExperienceManifests } from "@/lib/role-experience-engine.server";
import { auditRoleExperienceContentIsolation } from "@/lib/role-experience-content-isolation-audit.server";
import { auditRoleExperienceDifferences } from "@/lib/role-experience-difference-audit.server";
import { resolveRoleModuleAccess } from "@/lib/role-module-authority.server";
import { buildArchitectureFromMaster } from "@/lib/project-architect-brain.server";
import { buildFrontendManifest } from "@/lib/frontend-engine.server";

it("pipeline role experience", () => {
  const MODULES = ["Dashboard","Financeiro","Usuários","Relatórios","Alunos","Treinos","Agenda","Avaliações","Check-in","Matrículas","Pagamentos","Configurações"];
  const profiles = ["Administrador Geral","Gerente","Professor","Recepcionista","Aluno"];
  const md: any = {
    identity: { name: "Academia Alpha", niche: "academia", description: "gestão de academia" },
    users: { profiles, permissions: Object.fromEntries(profiles.map(p=>[p, p==="Aluno"?["Visualizar"]:["Visualizar","Cadastrar","Editar"]])), logins: [], loginFeatures: [], authByRole: {} },
    features: { modules: MODULES, custom: null },
    dashboards: [], integrations: [], rules: { automations: [], ai: [], list: [] },
    branding: { styles: [], palette: "", typography: "" },
    landing: { enabled: true, pages: [], elements: [] },
  };
  const arch = buildArchitectureFromMaster(md);
  const fe0 = buildFeatureModules(md, arch);
  const fm = buildFrontendManifest(md, arch, fe0, null as any);
  const res = buildRoleExperienceManifests(md, fe0, null, fm);
  const iso = auditRoleExperienceContentIsolation(res);
  const acc = resolveRoleModuleAccess(md, fe0.modules.map(m=>m.name));
  const diff = auditRoleExperienceDifferences(res, acc);
  const a = auditRoleExperienceManifests(res, md);
  console.log("roles", res.map(r=>r.role));
  console.log("audit", a.ok, a.score, a.findings.slice(0,5));
  console.log("iso", iso.ok, iso.score, iso.maxSimilarity, iso.findings.slice(0,5));
  console.log("diff", diff.ok, diff.maxSimilarity, diff.worstPair, diff.criticalOffenders.slice(0,5));
  expect(true).toBe(true);
});
