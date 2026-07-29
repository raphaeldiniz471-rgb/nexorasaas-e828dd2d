import { describe, it } from "vitest";
import type { MasterDocument } from "@/lib/master-document.server";
import { runSaasPipeline } from "@/lib/saas-pipeline.server";

const roles = ["Administrador", "Recepcionista", "Dentista", "Paciente"];
const md: MasterDocument = {
  identity: { name: "ClinicaFlow", slogan: "Gestão odontológica", type: "SaaS", niche: "clinica odontologica", goal: "Gerir clínica", problem: "Agenda dispersa", audience: "Clínicas", description: "SaaS de gestão", languages: ["pt-BR"], countries: ["BR"], business: "Clínica", aiPersona: false },
  branding: { brandName: "ClinicaFlow", styles: ["clean"], palette: "azul", typography: "sans", extras: [] },
  landing: { enabled: true, pages: ["Início"], elements: ["hero","precos"] },
  dashboards: [
    { name: "Visão da Clínica", kpis: ["Receita mensal", "Taxa de ocupação"] },
    { name: "Recepção", kpis: ["Consultas hoje", "Confirmações pendentes"] },
    { name: "Painel Clínico", kpis: ["Tratamentos ativos"] },
    { name: "Minha Área", kpis: ["Próxima consulta"] },
  ],
  users: {
    profiles: roles,
    permissions: {
      Administrador: ["read","create","update","delete","approve"],
      Recepcionista: ["read","create","update"],
      Dentista: ["read","update"],
      Paciente: ["read"],
    },
    logins: ["email"], loginFeatures: [], authByRole: {},
  },
  database: { features: [] }, integrations: [],
  features: { modules: ["Agenda", "Pacientes", "Financeiro", "Prontuários"], custom: null },
  rules: { automations: [], ai: [] }, meta: { createdBy: "wizard", sourceVersion: 1 },
};

describe("forense role_experience", () => {
  it("roda pipeline", async () => {
    const spec: Record<string, unknown> = { masterDocument: md, projectId: "forense-1" };
    const out = await runSaasPipeline("SaaS de gestão para clínica odontológica", spec);
    console.log("STATUS", out.status, "ERR", out.errorCode);
    for (const r of out.reports) console.log(`[${r.ok ? "OK " : "FAIL"}] ${r.agent} :: ${(r.notes||[]).join(" | ")}`);
    console.log("GATE", JSON.stringify(out.gate, null, 2).slice(0, 4000));
  }, 120000);
});
