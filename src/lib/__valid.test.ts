import { it, expect } from "vitest";
import type { MasterDocument } from "./master-document.server";
import { buildArchitectureFromMaster } from "./project-architect-brain.server";
import { buildFeatureModules } from "./feature-engine.server";
import { buildBusinessManifests } from "./business-rules-engine.server";
import { deriveDashboardIntelligence, intelligenceByModule } from "./dashboard-intelligence.server";
import { buildFrontendManifest } from "./frontend-engine.server";
import { buildRoleExperienceManifests } from "./role-experience-engine.server";
import { auditRoleExperienceContentIsolation } from "./role-experience-content-isolation-audit.server";

const roles = ["Administrador", "Recepcionista", "Dentista", "Paciente"];
const md: MasterDocument = {
  identity: { name: "ClinicaFlow", slogan: null, type: "SaaS", niche: "clinica", goal: "Operar a clínica", problem: "Processos dispersos", audience: "Clínicas", description: "Gestão clínica", languages: ["pt-BR"], countries: ["BR"], business: "Clínica", aiPersona: false },
  branding: { brandName: "ClinicaFlow", styles: ["clean"], palette: "azul", typography: "sans", extras: [] },
  landing: { enabled: true, pages: ["Início"], elements: [] },
  dashboards: [
    { name: "Visão da Clínica", kpis: ["Receita"] },
    { name: "Recepção", kpis: ["Consultas hoje"] },
    { name: "Clínico", kpis: ["Atendimentos"] },
    { name: "Minha Área", kpis: ["Próxima consulta"] },
  ],
  users: {
    profiles: roles,
    permissions: {
      Administrador: ["read", "create", "update", "delete", "aprovar"],
      Recepcionista: ["read", "criar", "editar"],
      Dentista: ["read", "editar"],
      Paciente: ["read"],
    },
    logins: ["email"], loginFeatures: [], authByRole: {},
  },
  database: { features: [] }, integrations: [],
  features: { modules: ["Agenda", "Pacientes", "Financeiro"], custom: null },
  rules: { automations: [], ai: [] }, meta: { createdBy: "wizard", sourceVersion: 1 },
} as any;

it("pipeline: feature engine -> role experience -> isolamento", () => {
  const arch = buildArchitectureFromMaster(md);
  const features = buildFeatureModules(md, arch);
  const business = buildBusinessManifests(md, arch, features);
  const intel = deriveDashboardIntelligence(features, business);
  const byId = intelligenceByModule(features, business as any);
  const fe = buildFrontendManifest(md, arch, features, business, null as any);
  const manifests = buildRoleExperienceManifests(md, features, business, fe);
  for (const m of manifests) {
    console.log(`\n### ${m.role} :: kpis=${m.kpis.length} widgets=${m.widgets.length}`);
    console.log(m.kpis.map((k: any) => " - " + k.label).join("\n"));
  }
  const audit = auditRoleExperienceContentIsolation(manifests);
  console.log("ISOLATION", JSON.stringify({ ok: audit.ok, score: audit.score, errors: (audit as any).errors }, null, 1).slice(0, 2000));
  expect(intel.length).toBeGreaterThan(0);
  expect(byId).toBeTruthy();
  expect(audit.ok).toBe(true);
});
