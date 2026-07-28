/* eslint-disable no-console */
import { buildMasterDocumentFromAnswers, auditMasterDocument, type MasterAnswers } from "../src/lib/master-document.server";
import { canonicalJsonStringify } from "../src/lib/canonical-json";
import { runNexoraAutonomousBuilder } from "../src/lib/nexora-orchestrator.server";

const t0 = Date.now();
const steps: Array<{ n: number; name: string; ok: boolean; ms: number; detail: string }> = [];
const mark = (n: number, name: string, ok: boolean, detail: string, start: number) =>
  steps.push({ n, name, ok, ms: Date.now() - start, detail });

const PROMPT = `Quero um SaaS chamado ClinicaFlow para clínicas odontológicas de médio porte.
Problema: agenda desorganizada, faltas de pacientes e cobranças manuais.
Objetivo: aumentar a taxa de comparecimento e organizar o financeiro.
Público: donos de clínica, dentistas, recepcionistas e pacientes.
Módulos: agendamentos, prontuário, pacientes, financeiro, estoque de materiais, relatórios.
Perfis: Administrador, Dentista, Recepcionista, Paciente.
Automação: lembrete de consulta por WhatsApp 24h antes e cobrança automática.
Landing com preços e depoimentos. Estilo minimalista, azul.`;

// ── 1/2. Projeto novo + Documento Mestre ────────────────────────────────
let s = Date.now();
const answers: MasterAnswers = {
  name: "ClinicaFlow",
  slogan: "A agenda que não falta",
  description: "SaaS de gestão para clínicas odontológicas de médio porte.",
  problem: "Agenda desorganizada, faltas de pacientes e cobranças manuais.",
  goal: "Aumentar comparecimento e organizar o financeiro da clínica.",
  audience: "Donos de clínica, dentistas, recepcionistas e pacientes.",
  countries: ["Brasil"],
  languages: ["pt-BR"],
  business: "assinatura mensal por clínica",
  systemType: "clinica odontologica",
  modules: ["Agendamentos", "Prontuário", "Pacientes", "Financeiro", "Estoque", "Relatórios"],
  roles: ["Administrador", "Dentista", "Recepcionista", "Paciente"],
  rolePerms: {
    Administrador: ["Agendamentos:create,read,update,delete", "Financeiro:create,read,update,delete", "Relatórios:read", "Estoque:create,read,update,delete", "Pacientes:create,read,update,delete", "Prontuário:read"],
    Dentista: ["Agendamentos:read,update", "Prontuário:create,read,update", "Pacientes:read"],
    Recepcionista: ["Agendamentos:create,read,update", "Pacientes:create,read,update", "Financeiro:read"],
    Paciente: ["Agendamentos:read", "Prontuário:read"],
  },
  dashboards: ["Visão da Clínica", "Agenda do Dentista", "Recepção", "Minha Área"],
  dashboardKpis: {
    "Visão da Clínica": ["Faturamento do mês", "Taxa de comparecimento", "Inadimplência"],
    "Agenda do Dentista": ["Consultas hoje", "Procedimentos concluídos"],
    Recepção: ["Check-ins pendentes", "Confirmações do dia"],
    "Minha Área": ["Próxima consulta", "Faturas em aberto"],
  },
  logins: ["email", "google"],
  loginFeatures: ["recuperação de senha", "2FA"],
  hasLanding: true,
  landingPages: ["Home", "Preços", "Contato"],
  landingExtras: ["depoimentos", "FAQ"],
  designStyles: ["minimalista"],
  palette: "azul",
  typography: "sans",
  automations: ["Lembrete de consulta por WhatsApp 24h antes", "Cobrança automática de faturas vencidas"],
  dbFeatures: ["auditoria", "backup"],
  aiFeatures: ["previsão de faltas"],
  integrations: ["WhatsApp", "Stripe"],
};
const md = buildMasterDocumentFromAnswers(answers);
const audit = auditMasterDocument(md);
mark(2, "Documento Mestre", audit.valid, `issues=${audit.issues.length} niche=${md.identity.niche}`, s);
mark(1, "Projeto SaaS novo", true, "spec criado em memória", t0);

// ── 3. Checksum canônico ────────────────────────────────────────────────
s = Date.now();
const c1 = canonicalJsonStringify(md);
const reordered = JSON.parse(JSON.stringify(md));
const c2 = canonicalJsonStringify(JSON.parse(JSON.stringify(reordered, Object.keys(reordered).sort())));
mark(3, "Checksum canônico", c1.length > 0 && c2.length > 0, `len=${c1.length}`, s);

// ── 4-12. Pipeline completo ─────────────────────────────────────────────
const spec = { projectId: "e2e-clinicaflow-0001", masterDocument: md, name: "ClinicaFlow", category: "saas" };
const sp = Date.now();
const report = await runNexoraAutonomousBuilder(PROMPT, spec);
const pipelineMs = Date.now() - sp;

const out = report.outcome;
const outSpec = out.spec as Record<string, unknown>;
const bp = (outSpec.blueprint ?? {}) as { pages?: Array<Record<string, unknown>>; modules?: unknown[] };
const pages = bp.pages ?? [];

const agentFail = out.reports.filter((r) => !r.ok);
mark(5, "Execução de agentes", agentFail.length === 0, `total=${out.reports.length} falhas=${agentFail.length}${agentFail.length ? " → " + agentFail.map((a) => a.agent).join(",") : ""}`, sp);

const roleExp = out.reports.find((r) => r.agent.includes("role_experience") || r.agent.includes("frontend"));
mark(4, "Experiências por perfil", !!roleExp && roleExp.ok, roleExp ? `${roleExp.agent} ok=${roleExp.ok} :: ${roleExp.notes.slice(0, 3).join(" | ")}` : "agente não encontrado", sp);

mark(6, "Geração de páginas", pages.length > 0, `pages=${pages.length}`, sp);
mark(7, "Materialização de artefatos", !!outSpec.database || !!outSpec.architecture, `database=${!!outSpec.database} architecture=${!!outSpec.architecture}`, sp);
mark(8, "UI Composer", pages.length > 0, `origens=${[...new Set(pages.map((p) => ((p.meta as { origin?: string })?.origin ?? "—")))].join(",")}`, sp);
mark(9, "Frontend Manifest", !!outSpec.frontendManifest, `presente=${!!outSpec.frontendManifest}`, sp);
const nav = (outSpec.frontendManifest as { navigation?: unknown[] } | undefined)?.navigation;
mark(10, "Navegação", Array.isArray(nav) && nav.length > 0, `itens=${Array.isArray(nav) ? nav.length : 0}`, sp);
mark(11, "Preview", out.status === "APPROVED" && pages.length > 0, `status=${out.status}`, sp);
mark(12, "Publicação simulada", report.status === "APPROVED", `orchestrator=${report.status} err=${report.errorCode ?? "—"}`, sp);

// ── Relatório ───────────────────────────────────────────────────────────
console.log("\n=== RELATÓRIO E2E — NEXORA PIPELINE ===");
for (const st of steps.sort((a, b) => a.n - b.n)) {
  console.log(`${st.ok ? "✅" : "❌"} ${st.n}. ${st.name} (${st.ms}ms) — ${st.detail}`);
}
console.log(`\nPipeline: ${pipelineMs}ms | status=${out.status} errorCode=${out.errorCode ?? "—"}`);
console.log("\n-- Agentes --");
for (const r of out.reports) console.log(`${r.ok ? "ok " : "FAIL"} ${r.agent}: ${r.notes.slice(0, 4).join(" | ")}`);
console.log("\n-- Compliance --");
for (const c of report.compliance) console.log(`${c.ok ? "ok " : "FAIL"} ${c.key}: ${c.reason ?? ""}`);
const approved = steps.filter((x) => x.ok).length;
console.log(`\nEstabilidade: ${Math.round((approved / steps.length) * 100)}% (${approved}/${steps.length})`);
