import { buildMasterDocumentFromAnswers, type MasterAnswers } from "../master-document.server";
import { buildArchitectureFromMaster } from "../project-architect-brain.server";
import { buildFeatureModules } from "../feature-engine.server";
import { buildBusinessManifests } from "../business-rules-engine.server";
import { buildFrontendManifest } from "../frontend-engine.server";
import { composeUI } from "../ui-composer.server";
import { detectNiche } from "../niche-library.server";

export const A: MasterAnswers = {
  name: "IronPulse", sloganMode: "existing", slogan: "Treino que mede resultado",
  description: "Academia de musculação com foco em treinos personalizados e avaliação física periódica",
  problem: "Alunos abandonam o treino por falta de acompanhamento",
  goal: "Reduzir evasão com acompanhamento de evolução física",
  audience: "Alunos de musculação de 18 a 45 anos", countries: ["Brasil"], languages: ["pt-BR"],
  business: "Academia", systemType: "Academia",
  modules: ["Alunos", "Treinos", "Avaliações físicas", "Planos e mensalidades", "Check-in"],
  roles: ["Administrador", "Personal trainer", "Aluno"],
  rolePerms: { Administrador: ["Alunos","Treinos","Avaliações físicas","Planos e mensalidades","Check-in"], "Personal trainer": ["Alunos","Treinos","Avaliações físicas"], Aluno: ["Treinos","Check-in"] },
  dashboards: ["Administrador", "Personal trainer"],
  dashboardKpis: { Administrador: ["Alunos ativos","Inadimplência","Check-ins do dia"], "Personal trainer": ["Treinos entregues","Avaliações pendentes"] },
  logins: ["E-mail e senha"], loginFeatures: ["Recuperação de senha"],
  hasLanding: true, landingPages: ["Home","Planos","Contato"], landingExtras: ["Depoimentos","FAQ"],
  designStyles: ["Moderno","Energético"], palette: "Preto e vermelho", typography: "Sans condensada",
  automations: ["Cobrança automática de mensalidade","Lembrete de avaliação física"],
  dbFeatures: ["Histórico de alterações"], aiFeatures: ["Sugestão de treino"],
  integrations: ["WhatsApp"],
};

export const B: MasterAnswers = {
  name: "Studio Vitta", sloganMode: "existing", slogan: "Sua rotina, seu ritmo",
  description: "Estúdio boutique de aulas coletivas com agenda por horário e turmas reduzidas",
  problem: "Salas ficam ociosas e alunos não conseguem reservar aula",
  goal: "Maximizar ocupação das turmas com reservas online",
  audience: "Mulheres 25-55 que buscam aulas coletivas", countries: ["Brasil","Portugal"], languages: ["pt-BR"],
  business: "Estúdio fitness", systemType: "Academia",
  modules: ["Turmas","Reservas","Professores","Salas","Pacotes de créditos","Lista de espera"],
  roles: ["Recepção","Professor","Aluno","Gestor"],
  rolePerms: { Recepção: ["Reservas","Turmas","Lista de espera"], Professor: ["Turmas","Reservas"], Aluno: ["Reservas","Pacotes de créditos"], Gestor: ["Turmas","Reservas","Professores","Salas","Pacotes de créditos","Lista de espera"] },
  dashboards: ["Gestor","Recepção"],
  dashboardKpis: { Gestor: ["Taxa de ocupação","Créditos consumidos","Aulas canceladas"], Recepção: ["Reservas de hoje","Lista de espera"] },
  logins: ["E-mail e senha","Google"], loginFeatures: ["Recuperação de senha","2FA"],
  hasLanding: true, landingPages: ["Home","Aulas","Preços","Sobre"], landingExtras: ["Galeria","Depoimentos"],
  designStyles: ["Minimalista","Elegante"], palette: "Verde e areia", typography: "Serifada editorial",
  automations: ["Confirmação de reserva","Promoção de lista de espera"],
  dbFeatures: ["Soft delete"], aiFeatures: [],
  integrations: ["Google Calendar"],
};

export function build(a: MasterAnswers, projectId: string) {
  const md = buildMasterDocumentFromAnswers(a);
  const seed = projectId.split("").reduce((acc, c) => (acc * 31 + c.charCodeAt(0)) >>> 0, 7);
  const arch = buildArchitectureFromMaster(md, seed);
  const features = buildFeatureModules(md, arch);
  const business = buildBusinessManifests(md, arch, features);
  const frontend = buildFrontendManifest(md, arch, features, business, null);
  const entities = arch.entities.map((e: any) => ({
    name: e.name ?? e, label: e.label ?? e.name ?? e,
    fields: e.fields ?? [{ name: "nome", type: "string" }], relations: [],
  }));
  const pages = [
    { slug: "/", title: md.identity.name!, type: "landing", sections: [] },
    { slug: "login", title: "Entrar", type: "auth", sections: [] },
    { slug: "cadastro", title: "Criar conta", type: "auth", sections: [] },
    { slug: "dashboard", title: "Dashboard", type: "dashboard", sections: [] },
    ...arch.modules.map((m: string) => ({ slug: m.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), title: m, type: "crud", sections: [] })),
  ];
  const spec: any = {
    projectId, systemType: "saas",
    intention: { goal: md.identity.goal, audience: md.identity.audience, business: md.identity.business, summary: md.identity.description, niche: md.identity.niche },
    entities, states: [], flows: [], seed: [], roles: arch.roles,
    permissions: [], modules: arch.modules.map((name: string) => ({ name, entities: [], routes: [] })),
    pages: [], routes: [], components: [], navigation: [], integrations: [],
    masterDocument: md, architecture: arch, featureModules: features, businessRules: business, frontend,
    blueprint: { pages },
  };
  const pack = detectNiche(`${md.identity.description} ${md.identity.audience}`) ?? undefined;
  const out = composeUI(spec, "saas", pack as any, projectId) as any;
  return { md, arch, features, business, frontend, spec: out };
}
