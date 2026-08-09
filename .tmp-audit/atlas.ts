import { buildMasterDocumentFromAnswers, type MasterAnswers } from "../src/lib/master-document.server";
import { runSaasPipeline } from "../src/lib/saas-pipeline.server";

const sourcePrompt = `Crie um SaaS complexo chamado Atlas: plataforma completa de gestão de operações, logística e atendimento para empresas. Módulos: operações, pedidos, fornecedores, estoque, entregas, clientes, equipe, chamados, agenda, relatórios, notificações, documentos, auditoria. Foco em operações e logística (não é CRM genérico). Dashboard operacional com pedidos em andamento, concluídos, entregas pendentes, estoque, alertas, chamados abertos, desempenho, atividades recentes, indicadores e gráficos. Multi-tenant com RLS real. Landing premium com preview do produto.`;

const answers: MasterAnswers = {
  sourcePrompt,
  name: "Atlas",
  sloganMode: "ai",
  description: "Plataforma de gestão de operações, logística e atendimento para empresas.",
  problem: "Empresas perdem prazos e estoque por operação fragmentada entre planilhas, WhatsApp e sistemas isolados.",
  goal: "Centralizar pedidos, estoque, entregas, fornecedores e chamados em uma operação única e auditável.",
  audience: "Gestores de operações e logística em distribuidoras, indústrias e operadores logísticos.",
  business: "SaaS B2B por assinatura, cobrança por organização e usuários operacionais.",
  systemType: "SaaS",
  countries: ["Brasil"],
  languages: ["pt-BR"],
  modules: ["Operações","Pedidos","Estoque","Entregas","Fornecedores","Clientes","Chamados","Equipe","Agenda","Documentos","Notificações","Relatórios","Auditoria"],
  customModules: "Movimentações de estoque com alerta de estoque mínimo; ciclo de entrega PREPARING→DISPATCHED→IN_TRANSIT→DELIVERED; tickets com mensagens e SLA.",
  roles: ["OWNER","ADMIN","MANAGER","OPERATOR","MEMBER"],
  rolePerms: {
    OWNER: ["Operações","Pedidos","Estoque","Entregas","Fornecedores","Clientes","Chamados","Equipe","Agenda","Documentos","Relatórios","Auditoria"],
    ADMIN: ["Operações","Pedidos","Estoque","Entregas","Fornecedores","Clientes","Chamados","Equipe","Agenda","Documentos","Relatórios","Auditoria"],
    MANAGER: ["Operações","Pedidos","Estoque","Entregas","Fornecedores","Clientes","Chamados","Agenda","Relatórios"],
    OPERATOR: ["Pedidos","Estoque","Entregas","Chamados","Agenda"],
    MEMBER: ["Pedidos","Chamados","Agenda"],
  },
  dashboards: ["Operacional"],
  dashboardKpis: { Operacional: ["Pedidos em andamento","Pedidos concluídos","Entregas pendentes","Estoque crítico","Chamados abertos","Desempenho operacional"] },
  logins: ["Email e senha"],
  loginFeatures: ["Recuperação de senha","2FA"],
  hasLanding: true,
  landingPages: ["Home","Funcionalidades","Preços","Contato"],
  landingExtras: ["Preview do produto","Métricas","FAQ"],
  designStyles: ["Moderno","Tecnológico","Minimalista"],
  palette: "Azul profundo + grafite + verde operacional",
  typography: "Sans-serif geométrica",
  automations: ["Alerta de estoque baixo","Notificação de entrega próxima do prazo","Atribuição automática de chamado"],
  dbFeatures: ["Multi-tenant","RLS","Auditoria"],
  aiFeatures: ["Resumo diário da operação"],
  integrations: [],
};

const md = buildMasterDocumentFromAnswers(answers);
const out = await runSaasPipeline(sourcePrompt, { masterDocument: md, projectId: "atlas-regression" });

const bp = (out.spec as any).blueprint ?? {};
const pages: any[] = bp.pages ?? [];
console.log("STATUS:", out.status, out.errorCode ?? "");
console.log("GATE.ok:", out.gate.ok);
console.log("GATE.errors:", JSON.stringify(out.gate.errors, null, 2));
console.log("PAGES:", pages.map((p) => p.slug ?? p.route).join(", "));
const landing = pages.find((p) => (p.slug ?? "") === "/" || p.kind === "landing");
console.log("LANDING SECTIONS:", (landing?.sections ?? []).map((s: any) => s.kind ?? s.type).join(" → "));
const bad = pages.filter((p) => /nexus/i.test(JSON.stringify(p.meta ?? {})));
console.log("CROSS-PROJECT LEAK:", bad.length);
console.log("REPORTS:", out.reports.map((r: any) => `${r.agent}:${r.ok ? "ok" : "FAIL"}`).join(" | "));
for (const r of out.reports as any[]) if (!r.ok) console.log("FAIL DETAIL", r.agent, JSON.stringify(r.notes ?? r.errors ?? []).slice(0, 800));
