/**
 * Nexora — Auditor Supremo de Regras.
 * Verifica se o Criador de Projetos OBEDECEU as regras (0–18),
 * não apenas se o resultado ficou bonito.
 *
 * Complementa src/lib/project-auditor.ts:
 *  - project-auditor.ts    → qualidade do artefato (score visual/estrutural)
 *  - project-rules-auditor → aderência às regras do sistema (compliance)
 */
import { auditProject, type AuditInput, type AuditReport } from "./project-auditor";
import { detectNiche } from "./saas-niche-blueprints";

export type RuleStatus = "applied" | "partial" | "ignored" | "n/a";

export type RuleCheck = {
  id: string;              // ex.: "R0", "R13", "R17"
  name: string;
  status: RuleStatus;
  problem?: string;
  fix?: string;
};

export type RulesAuditReport = {
  project: string;
  type: AuditInput["detectedType"];
  niche: string | null;
  scores: {
    interpretation: number;   // 0–20
    rulesCompliance: number;  // 0–25
    structure: number;        // 0–25
    visual: number;           // 0–15
    technical: number;        // 0–15
    total: number;            // 0–100
  };
  status: "APPROVED" | "BLOCK_DELIVERY" | "REJECTED";
  rulesApplied: string[];
  rulesIgnored: string[];
  rulesPartial: string[];
  criticalErrors: string[];
  requiredFixes: string[];
  checks: RuleCheck[];
  base: AuditReport;         // relatório do auditor de qualidade
};

/** Auditoria de aderência às regras 0–18. */
export function auditProjectRules(input: AuditInput): RulesAuditReport {
  const base = auditProject(input);
  const checks: RuleCheck[] = [];
  const prompt = (input.requestedPrompt || "").toLowerCase();
  const niche = detectNiche(input.requestedPrompt);

  // R0 — Classificação (SaaS vs empresa)
  const wantsSaas = /(saas|plataforma|sistema|software|aplicativo|ferramenta|gest(ã|a)o|dashboard para)/.test(prompt);
  const gotSaas = input.detectedType === "saas";
  checks.push({
    id: "R0",
    name: "Classificação (empresa × SaaS)",
    status: wantsSaas === gotSaas ? "applied" : "ignored",
    problem: wantsSaas !== gotSaas ? `Pedido pedia ${wantsSaas ? "SaaS" : "site do negócio"}, entregue ${input.detectedType}.` : undefined,
    fix: wantsSaas !== gotSaas ? "Reclassificar o projeto e regenerar com o tipo correto." : undefined,
  });

  // R9/R10/R11 — Landing/hero (checa seções mínimas)
  const sec = new Set((input.sections ?? []).map((s) => s.toLowerCase()));
  const landingOk = ["hero", "benefits", "faq", "final_cta"].every((s) => sec.has(s));
  checks.push({
    id: "R9-R11",
    name: "Landing de vendas + composição visual",
    status: landingOk ? "applied" : sec.size ? "partial" : "ignored",
    problem: !landingOk ? "Landing sem seções obrigatórias (hero/benefits/faq/final_cta)." : undefined,
    fix: !landingOk ? "Adicionar seções que faltam na ordem canônica da regra 9." : undefined,
  });

  // R12/R13/R15 — Dashboard e módulos do nicho
  if (gotSaas) {
    const hasDash = !!input.dashboardMetrics?.length;
    const hasMods = !!input.modules?.length;
    checks.push({
      id: "R12-R15",
      name: "Dashboard + módulos específicos do nicho",
      status: hasDash && hasMods ? "applied" : hasDash || hasMods ? "partial" : "ignored",
      problem: !hasDash || !hasMods ? "SaaS sem dashboard operacional ou módulos do nicho." : undefined,
      fix: "Aplicar blueprint do nicho (saas-niche-blueprints.ts) 100%.",
    });
  }

  // R17 — SaaS = landing + auth + app interna
  if (gotSaas) {
    const complete =
      input.hasAuth &&
      input.hasSignupPage &&
      input.hasLoginPage &&
      input.hasSignupCta &&
      input.hasLoginCta &&
      (input.hasInternalApp ?? !!input.dashboardMetrics?.length) &&
      !(input.primaryCta && /whats/i.test(input.primaryCta));
    checks.push({
      id: "R17",
      name: "SaaS = landing pública + autenticação + app interna",
      status: complete ? "applied" : "ignored",
      problem: !complete ? "SAAS_INCOMPLETE: falta cadastro/login/CTAs ou área interna, ou CTA principal é WhatsApp." : undefined,
      fix: "Garantir botões 'Criar conta'/'Entrar', páginas de auth e dashboard do nicho.",
    });
  }

  // R18 — Organização de imagens
  const layout = input.imageLayout;
  const stacked = layout && (layout.benefits === "stacked" || layout.services === "stacked" || layout.features === "stacked");
  checks.push({
    id: "R18",
    name: "Imagens em grid de cards (nunca empilhadas)",
    status: layout ? (stacked ? "ignored" : "applied") : "n/a",
    problem: stacked ? "Imagens empilhadas verticalmente em benefícios/serviços/funcionalidades." : undefined,
    fix: stacked ? "Converter para grid responsivo (3 col desktop / 1 col mobile)." : undefined,
  });

  // R14 — Imagens dentro do nicho
  const offtopic = base.issues.filter((i) => i.area === "visual" && /fora do nicho/i.test(i.message));
  checks.push({
    id: "R14",
    name: "Imagens dentro do contexto do nicho",
    status: offtopic.length ? "ignored" : "applied",
    problem: offtopic.length ? offtopic.map((i) => i.message).join(" · ") : undefined,
    fix: offtopic.length ? "Trocar imagens off-topic por criativos do nicho." : undefined,
  });

  // R6/R7 — UX/técnica mínima
  checks.push({
    id: "R6-R7",
    name: "UX/técnica (estados vazios, permissões, DB)",
    status:
      input.hasDatabase && input.hasEmptyStates
        ? input.hasPermissions ? "applied" : "partial"
        : "ignored",
    problem:
      !input.hasDatabase ? "Sem banco relacional." :
      !input.hasEmptyStates ? "Sem estados vazios." :
      !input.hasPermissions ? "Sem sistema de permissões." : undefined,
    fix: "Adicionar itens ausentes de UX/técnica.",
  });

  // ─── Pontuação por eixo ───────────────────────────────────────
  const critical = base.criticalErrors.length;
  const majors = base.issues.filter((i) => i.severity === "major").length;

  const interpretation = penalize(20, checks[0].status === "ignored" ? 20 : 0);
  const rulesCompliance = penalize(
    25,
    checks.filter((c) => c.status === "ignored").length * 6 +
    checks.filter((c) => c.status === "partial").length * 3,
  );
  const structure = penalize(25, critical * 8 + majors * 3);
  const visual = penalize(15, Math.max(0, 8 - (input.designScore ?? 7)) * 2 + (stacked ? 6 : 0));
  const technical = penalize(
    15,
    (!input.hasDatabase ? 6 : 0) + (!input.hasPermissions ? 3 : 0) + (!input.hasEmptyStates ? 3 : 0),
  );
  const total = interpretation + rulesCompliance + structure + visual + technical;

  const rulesApplied = checks.filter((c) => c.status === "applied").map((c) => `${c.id} ${c.name}`);
  const rulesIgnored = checks.filter((c) => c.status === "ignored").map((c) => `${c.id} ${c.name}`);
  const rulesPartial = checks.filter((c) => c.status === "partial").map((c) => `${c.id} ${c.name}`);

  const status: RulesAuditReport["status"] =
    base.status === "BLOCK_DELIVERY"
      ? "BLOCK_DELIVERY"
      : total >= 90 && critical === 0 && rulesIgnored.length === 0
        ? "APPROVED"
        : "REJECTED";


  return {
    project: base.name,
    type: input.detectedType,
    niche: niche?.slug ?? null,
    scores: { interpretation, rulesCompliance, structure, visual, technical, total },
    status,
    rulesApplied,
    rulesIgnored,
    rulesPartial,
    criticalErrors: base.criticalErrors,
    requiredFixes: checks.filter((c) => c.fix && c.status !== "applied").map((c) => `[${c.id}] ${c.fix}`),
    checks,
    base,
  };
}

function penalize(max: number, penalty: number): number {
  return Math.max(0, Math.min(max, max - penalty));
}

/** Relatório textual (logs/UI). */
export function renderRulesAuditReport(r: RulesAuditReport): string {
  const line = (c: RuleCheck) =>
    `${statusIcon(c.status)} ${c.id} · ${c.name}${c.problem ? ` — ${c.problem}` : ""}`;
  return [
    "═══ AUDITORIA DE REGRAS NEXORA ═══",
    `Projeto: ${r.project}`,
    `Tipo: ${r.type}${r.niche ? ` · Nicho: ${r.niche}` : ""}`,
    `Score: ${r.scores.total}/100 (interp ${r.scores.interpretation}/20 · regras ${r.scores.rulesCompliance}/25 · estrutura ${r.scores.structure}/25 · visual ${r.scores.visual}/15 · técnico ${r.scores.technical}/15)`,
    `Status: ${r.status === "APPROVED" ? "APROVADO ✅" : "REPROVADO ❌"}`,
    "",
    "Checks:",
    ...r.checks.map(line),
    r.criticalErrors.length ? `\nErros críticos:\n - ${r.criticalErrors.join("\n - ")}` : "",
    r.requiredFixes.length ? `\nCorreções obrigatórias:\n - ${r.requiredFixes.join("\n - ")}` : "",
  ].filter(Boolean).join("\n");
}

function statusIcon(s: RuleStatus): string {
  return s === "applied" ? "✅" : s === "partial" ? "⚠️" : s === "ignored" ? "❌" : "—";
}

export const RULES_AUDITOR_DIRECTIVE = `═══ AUDITOR DE REGRAS (compliance, roda junto do auditor de qualidade) ═══
Além do auditor de qualidade (project-auditor.ts), toda entrega passa pelo
auditor de regras (project-rules-auditor.ts → auditProjectRules).
Ele verifica se as regras 0–18 do Criador foram APLICADAS, PARCIAIS ou IGNORADAS.
Aprovar apenas quando: total ≥ 90, 0 erros críticos e 0 regras ignoradas.
Caso contrário, corrigir os itens em requiredFixes e re-auditar.`;
