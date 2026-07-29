import { describe, it } from "vitest";
import type { MasterDocument } from "@/lib/master-document.server";
import { buildArchitectureFromMaster } from "@/lib/project-architect-brain.server";
import { buildFeatureModules } from "@/lib/feature-engine.server";
import { buildBusinessRuleManifests } from "@/lib/business-rules-engine.server";
import { buildFrontendManifest } from "@/lib/frontend-engine.server";
import { buildRoleExperienceManifests, auditRoleExperienceManifests } from "@/lib/role-experience-engine.server";

const roles = ["Administrador", "Recepcionista", "Dentista", "Paciente"];
const md: MasterDocument = {
  identity: { name: "ClinicaFlow", slogan: "x", type: "SaaS", niche: "clinica odontologica", goal: "Gerir clínica", problem: "Agenda dispersa", audience: "Clínicas", description: "SaaS", languages: ["pt-BR"], countries: ["BR"], business: "Clínica", aiPersona: false },
  branding: { brandName: "ClinicaFlow", styles: ["clean"], palette: "azul", typography: "sans", extras: [] },
  landing: { enabled: true, pages: ["Início"], elements: ["hero"] },
  dashboards: [
    { name: "Visão da Clínica", kpis: ["Receita mensal", "Taxa de ocupação"] },
    { name: "Recepção", kpis: ["Consultas hoje", "Confirmações pendentes"] },
    { name: "Painel Clínico", kpis: ["Tratamentos ativos"] },
    { name: "Minha Área", kpis: ["Próxima consulta"] },
  ],
  users: { profiles: roles, permissions: {
      Administrador: ["read","create","update","delete","approve"],
      Recepcionista: ["read","create","update"],
      Dentista: ["read","update"],
      Paciente: ["read"] }, logins: ["email"], loginFeatures: [], authByRole: {} },
  database: { features: [] }, integrations: [],
  features: { modules: ["Agenda", "Pacientes", "Financeiro", "Prontuários"], custom: null },
  rules: { automations: [], ai: [] }, meta: { createdBy: "wizard", sourceVersion: 1 },
};

describe("role_experience isolado", () => {
  it("gera + audita", async () => {
    const arch = buildArchitectureFromMaster(md, 7);
    const fe = buildFeatureModules(md, arch);
    const br = buildBusinessRuleManifests(md, arch, fe);
    const fm = buildFrontendManifest(md, arch, fe, br as never);
    let manifests;
    try { manifests = buildRoleExperienceManifests(md, fe, br as never, fm as never); }
    catch (e) { console.log("THROW", (e as Error).name, (e as Error).message, "\n", (e as Error).stack); return; }
    const a = auditRoleExperienceManifests(manifests, md);
    console.log("AUDIT ok=", a.ok, "score=", a.score);
    for (const f of a.findings) console.log(` finding ${f.severity} ${f.id} :: ${f.message}`);
    const { auditRoleExperienceContentIsolation } = await import("@/lib/role-experience-content-isolation-audit.server");
    const iso = auditRoleExperienceContentIsolation(manifests);
    console.log("ISO ok=", iso.ok, "score=", iso.score, "maxSim=", iso.maxSimilarity);
    for (const f of iso.findings) console.log(` iso ${f.severity} ${f.id} :: ${f.message}`);
    const { resolveRoleModuleAccess } = await import("@/lib/role-module-authority.server");
    const { auditRoleExperienceDifferences } = await import("@/lib/role-experience-difference-audit.server");
    const diff = auditRoleExperienceDifferences(manifests, resolveRoleModuleAccess(md, fe.modules.map((m) => m.name)));
    console.log("DIFF ok=", diff.ok, "maxSim=", diff.maxSimilarity, "worst=", diff.worstPair);
    for (const o of diff.criticalOffenders.slice(0,10)) console.log(` shared ${o.dimension} "${o.item}" -> ${o.roles.join(", ")}`);
    for (const m of manifests) console.log(`ROLE ${m.role} home=${(m as never as {home?:{slug:string}}).home?.slug} nav=${m.navigation?.length} kpis=${m.kpis?.length} widgets=${m.dashboard?.widgets?.length} actions=${m.quickActions?.length}`);
  }, 120000);
});
