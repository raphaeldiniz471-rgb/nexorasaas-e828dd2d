/**
 * NEXORA — Auditoria da Arquitetura Dinâmica (Etapa 3).
 *
 * Responde às 8 perguntas obrigatórias do prompt "Fim dos Templates Fixos"
 * varrendo o código SaaS ativo do repositório. Cada resposta positiva
 * (violação) inclui arquivo, função, motivo, impacto e correção sugerida.
 *
 * Uso: importar de scripts/auditoria; não é rodado no pipeline runtime.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export type DynamicAuditFinding = {
  question: string;
  positive: boolean;
  hits: Array<{ file: string; line: number; snippet: string; reason: string; impact: string; fix: string }>;
};

export type DynamicAuditReport = {
  root: string;
  status: "PASS" | "VIOLATIONS";
  findings: DynamicAuditFinding[];
};

const IGNORED = /node_modules|\.git|dist|build|\.next|routeTree\.gen|master-document-parser\.server|dynamic-architecture-audit|master-source-of-truth-audit|niche-library|saas-niche-blueprints/;

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (IGNORED.test(p)) continue;
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(p)) out.push(p);
  }
  return out;
}

type Rule = {
  q: string;
  re: RegExp;
  reason: string;
  impact: string;
  fix: string;
};

const RULES: Rule[] = [
  {
    q: "Existe algum template sendo usado como origem de geração?",
    re: /generateFrom(Template|Blueprint)\s*\(|TEMPLATE_REGISTRY|DEFAULT_TEMPLATE\b/,
    reason: "Uso de template como fonte de geração",
    impact: "Projetos ficam estruturalmente iguais entre nichos",
    fix: "Substituir por buildArchitectureFromMaster(md)",
  },
  {
    q: "Existe algum hardcode de módulos/entidades/menus?",
    re: /\[\s*["'](Cadastros|Operação|Relatórios|Usuario|Cliente|Registro)["'][^\]]*\]/,
    reason: "Array literal de módulos/entidades genéricos",
    impact: "Ignora escolhas do Wizard e produz produto padrão",
    fix: "Derivar de getModules(md)/getEntities via Architect Brain",
  },
  {
    q: "Existe algum menu fixo?",
    re: /const\s+(MENU|SIDEBAR|NAV)_ITEMS\s*=\s*\[/,
    reason: "Menu literal fora do MD",
    impact: "Perfis veem itens não autorizados / não pedidos",
    fix: "Usar architecture.menus[role]",
  },
  {
    q: "Existe algum Dashboard fixo?",
    re: /EXPECTED_TABS|DEFAULT_DASHBOARD|FIXED_KPIS|const\s+DASHBOARD_LAYOUT\s*=/,
    reason: "Dashboard com estrutura fixa",
    impact: "KPIs/widgets iguais para todos os SaaS",
    fix: "Usar architecture.dashboards derivado do MD",
  },
  {
    q: "Existe alguma Landing fixa?",
    re: /LANDING_SECTIONS\s*=\s*\[|DEFAULT_LANDING\b|const\s+HERO_TEMPLATE\s*=/,
    reason: "Landing com seções literais",
    impact: "Landings idênticas entre projetos",
    fix: "Usar architecture.landing.sections + Copywriter",
  },
  {
    q: "Existe algum Banco genérico (schema fixo)?",
    re: /CREATE\s+TABLE\s+public\.(users|clients|records|items)\s*\(/i,
    reason: "Migração com tabela genérica",
    impact: "Banco não reflete módulos do Wizard",
    fix: "Gerar schema dinamicamente das architecture.entities",
  },
  {
    q: "Existe alguma Copy reutilizada (templates de texto)?",
    re: /const\s+(HEADLINE|SUBHEADLINE|CTA)_TEMPLATES?\s*=/,
    reason: "Templates literais de copy",
    impact: "Landings falam a mesma coisa",
    fix: "Somente Copywriter (saas-landing-copywriter) com briefing MD",
  },
  {
    q: "Existe decisão tomada fora do Documento Mestre?",
    re: /parseBriefing\s*\(|briefing\s*\.\s*match\s*\(|prompt\s*\.match\s*\(\s*\/[^/]+\/[gim]*\s*\)/,
    reason: "Leitura do prompt bruto para decidir estrutura",
    impact: "Ignora Parser Universal e escolhas explícitas do Wizard",
    fix: "Usar acessors do MD (master-document-accessors)",
  },
];

export function runDynamicArchitectureAudit(root = "src"): DynamicAuditReport {
  const files = walk(root);
  const findings: DynamicAuditFinding[] = RULES.map((r) => ({ question: r.q, positive: false, hits: [] }));
  for (const f of files) {
    let text: string;
    try {
      text = readFileSync(f, "utf8");
    } catch {
      continue;
    }
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      RULES.forEach((rule, idx) => {
        if (rule.re.test(line)) {
          findings[idx].positive = true;
          findings[idx].hits.push({
            file: relative(process.cwd(), f),
            line: i + 1,
            snippet: line.trim().slice(0, 160),
            reason: rule.reason,
            impact: rule.impact,
            fix: rule.fix,
          });
        }
      });
    });
  }
  const status = findings.some((f) => f.positive) ? "VIOLATIONS" : "PASS";
  return { root, status, findings };
}
