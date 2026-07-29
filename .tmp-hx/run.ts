import { buildArchitectureFromMaster } from "../src/lib/project-architect-brain.server";
import { buildFeatureModules, auditFeatureEngine } from "../src/lib/feature-engine.server";
import { buildBusinessManifests } from "../src/lib/business-rules-engine.server";
import { buildFrontendManifest, auditFrontendManifest } from "../src/lib/frontend-engine.server";
import { buildRoleExperienceManifests, auditRoleExperienceManifests } from "../src/lib/role-experience-engine.server";
import { resolveRoleModuleAccess } from "../src/lib/role-module-authority.server";

const CASES: Array<[string, string, string[], Record<string,string[]>, string[]]> = [
  ["Academia CrossFit", "academia", ["Coach","Atleta"], { Coach:["Visualizar","Cadastrar","Editar","Excluir"], Atleta:["Visualizar","Editar"] }, ["Dashboard","Treinos","Avaliações","Agenda","Check-in","Alunos","Financeiro","Relatórios","Usuários","Perfil","Pagamentos"]],
  ["Clínica", "clinica medica", ["Médico","Paciente","Recepcionista"], { "Médico":["Visualizar","Cadastrar","Editar"], Paciente:["Visualizar"], Recepcionista:["Visualizar","Cadastrar","Editar"] }, ["Dashboard","Agenda","Prontuário","Pacientes","Exames","Financeiro","Relatórios","Usuários","Perfil","Pagamentos"]],
  ["Escola", "escola de idiomas", ["Administrador","Professor","Aluno"], { Administrador:["Visualizar","Cadastrar","Editar","Excluir","Aprovar"], Professor:["Visualizar","Cadastrar","Editar"], Aluno:["Visualizar"] }, ["Dashboard","Cursos","Aulas","Matrículas","Agenda","Avaliações","Financeiro","Relatórios","Usuários","Perfil","Pagamentos"]],
  ["Imobiliária", "imobiliaria", ["Vendedor","Cliente"], { Vendedor:["Visualizar","Cadastrar","Editar"], Cliente:["Visualizar"] }, ["Dashboard","CRM","Imóveis","Propostas","Clientes","Agenda","Financeiro","Relatórios","Usuários","Perfil","Pagamentos"]],
];

for (const [name, niche, profiles, permissions, mods] of CASES) {
  const md: any = {
    identity: { name, niche, description: `SaaS de ${niche}` },
    users: { profiles, permissions, logins: ["email"], loginFeatures: [], authByRole: {} },
    features: { modules: mods, custom: null },
    dashboards: [], integrations: [],
    rules: { automations: [], ai: [], business: [] },
    branding: { styles: [], palette: "", typography: "" },
    landing: { enabled: true, pages: [], elements: [] },
    business: {}, data: {}, ui: {},
  };
  try {
    const arch = buildArchitectureFromMaster(md, 7);
    const access = resolveRoleModuleAccess(md, arch.modules);
    const feat = buildFeatureModules(md, arch);
    const fa = auditFeatureEngine(feat as any, md, arch);
    const biz = buildBusinessManifests(md, arch, feat);
    const fe = buildFrontendManifest(md, arch, feat, biz, null);
    const fAudit = auditFrontendManifest(fe, md, arch, feat);
    const rex = buildRoleExperienceManifests(md, feat, biz, fe);
    const rAudit = auditRoleExperienceManifests(rex as any, md as any);
    console.log(`\n=== ${name} (${niche}) ===`);
    for (const r of access.roles) {
      console.log(` ${r.role} [${r.authority}] módulos=${r.grants.length} perms=${JSON.stringify(r.declared)}`);
      console.log(`   → ${r.grants.map(g=>g.module).join(", ")}`);
    }
    for (const d of fe.dashboards) console.log(` dashboard ${d.role}: kpis=${JSON.stringify(Object.keys(d)).slice(0,160)} widgets=${(d.widgets||[]).length}`);
    console.log(` featureAudit ok=${fa.ok} errors=${(fa.errors||[]).slice(0,3).join(" | ")}`);
    console.log(` frontendAudit ok=${fAudit.ok} errors=${(fAudit.errors||[]).slice(0,3).join(" | ")}`);
    console.log(` roleExperienceAudit ok=${(rAudit as any).ok ?? (rAudit as any).passed} errors=${((rAudit as any).findings||[]).map((f:any)=>f.id+":"+f.role).slice(0,3).join(" | ")}`);
  } catch (e:any) { console.log(`\n=== ${name} === FALHOU: ${e.message}`); }
}
