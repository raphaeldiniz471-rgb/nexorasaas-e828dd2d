/**
 * NEXORA — AUTHORITY SCAN INDEPENDENTE.
 *
 * Valida, sem depender da auditoria criativa completa, se cada decisão do
 * sistema é tomada exclusivamente pela autoridade responsável.
 *
 * uso: bun .audit-authority/run-authority-audit.ts
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export type Severity = "critical" | "high" | "medium";

export type AuthorityDomain = {
  id: string;
  label: string;
  /** Arquivos que PODEM decidir neste domínio. */
  authorized: RegExp[];
  /** Superfície auditada (quem não pode decidir). */
  surface: RegExp[];
  rules: Array<{ rule: string; re: RegExp; severity: Severity }>;
};

export type AuthorityViolation = {
  domain: string;
  code: string;
  file: string;
  line: number;
  rule: string;
  severity: Severity;
  snippet: string;
};

const TS = /\.tsx?$/;

export const DOMAINS: AuthorityDomain[] = [
  {
    id: "creative",
    label: "Creative Authority",
    authorized: [/^src\/lib\/creative-.*\.ts$/, /^src\/lib\/design-architecture-engine\.ts$/],
    surface: [/^src\/lib\/.*(composer|render|landing|frontend-engine|dashboard-intelligence|copywriting|ui-).*\.tsx?$/, /^src\/components\/ai-builder\/system-render-engine\.tsx$/],
    rules: [
      { rule: "hardcoded-color", re: /#[0-9a-fA-F]{6}\b|\b(?:oklch|hsl|rgb)a?\(\s*\d/, severity: "critical" },
      { rule: "hardcoded-typeface", re: /\b(Inter|Sora|Manrope|Figtree|Fraunces|Space Grotesk|DM Sans|Epilogue|Karla|Archivo|Lora|IBM Plex|Poppins)\b/, severity: "critical" },
      { rule: "random-creative-choice", re: /Math\.random\s*\(/, severity: "critical" },
      { rule: "local-section-order", re: /sectionOrder\s*[:=]\s*\[/, severity: "high" },
    ],
  },
  {
    id: "business",
    label: "Business Authority",
    authorized: [/^src\/lib\/business-.*\.ts$/, /^src\/lib\/executable-rules.*\.ts$/],
    surface: [/^src\/lib\/.*(controller|action|service|crud)\.ts$/, /^src\/routes\/api\/.*\.ts$/],
    rules: [
      { rule: "inline-business-decision", re: /if\s*\(.*\b(status|plano|role|permissao|permission)\b.*\)\s*\{?\s*(return|throw)/i, severity: "high" },
      { rule: "hardcoded-price-rule", re: /\b(desconto|taxa|comissao|multa)\s*[:=]\s*0?\.\d+/i, severity: "high" },
    ],
  },
  {
    id: "runtime",
    label: "Runtime Authority",
    authorized: [/^src\/lib\/business-runtime.*\.ts$/, /^src\/lib\/runtime-.*\.ts$/],
    surface: [/^src\/lib\/.*adapter.*\.ts$/, /^src\/lib\/.*mutation.*\.ts$/],
    rules: [
      { rule: "adapter-reads-manifest", re: /\bmanifest\.(rules|businessRules)\b/, severity: "critical" },
      { rule: "object-literal-state-mutation", re: /\bstate\s*=\s*\{/, severity: "high" },
    ],
  },
  {
    id: "database",
    label: "Database Authority",
    authorized: [/^src\/lib\/database-.*\.ts$/, /^src\/lib\/saas-artifact.*\.ts$/, /^src\/lib\/entity-identity\.ts$/, /^src\/lib\/saas-migration-engine\.server\.ts$/, /^src\/lib\/artifact-materialization-gate\.server\.ts$/, /^src\/lib\/enterprise-quality-engine\.server\.ts$/],
    surface: [/^src\/lib\/(?!database-|saas-artifact|entity-identity).*\.server\.ts$/],
    rules: [
      { rule: "raw-ddl-outside-database-authority", re: /\b(CREATE TABLE|ALTER TABLE|DROP TABLE)\b/i, severity: "critical" },
      { rule: "table-name-literal", re: /\.from\(\s*["'`]tbl_/, severity: "medium" },
    ],
  },
  {
    id: "frontend",
    label: "Frontend Authority",
    authorized: [/^src\/lib\/frontend-engine\.server\.ts$/, /^src\/lib\/role-.*\.ts$/],
    surface: [/^src\/lib\/ui-.*\.ts$/, /^src\/components\/ai-builder\/system-render-engine\.tsx$/],
    rules: [
      { rule: "hardcoded-navigation", re: /EXPECTED_TABS|const\s+MENU\s*=\s*\[/, severity: "critical" },
      { rule: "hardcoded-page-list", re: /const\s+(GLOBAL_PAGES|DEFAULT_PAGES|globals)\s*[:=]\s*\[/, severity: "critical" },
    ],
  },
  {
    id: "ui",
    label: "UI Authority",
    authorized: [/^src\/lib\/ui-composer\.server\.ts$/, /^src\/lib\/ui-intent-composer\.server\.ts$/],
    surface: [/^src\/components\/ai-builder\/.*\.tsx$/],
    rules: [
      { rule: "page-created-outside-composer", re: /pages\.push\(\s*\{/, severity: "critical" },
      { rule: "section-invented-in-renderer", re: /sections\s*=\s*\[\s*["']/, severity: "high" },
    ],
  },
  {
    id: "pipeline",
    label: "Pipeline Authority",
    authorized: [/^src\/lib\/saas-pipeline\.server\.ts$/, /^src\/lib\/project-pipeline-dispatcher\.server\.ts$/, /^src\/lib\/project-pipeline\.server\.ts$/],
    surface: [/^src\/lib\/.*\.functions\.ts$/, /^src\/routes\/.*\.tsx?$/],
    rules: [
      { rule: "parallel-pipeline", re: /runProjectPipeline\s*\(|runLegacyPipeline\s*\(/, severity: "critical" },
      { rule: "fire-and-forget-generation", re: /(composeUI|runSaasPipeline)\s*\([^)]*\)\s*;\s*$/, severity: "high" },
    ],
  },
  {
    id: "role",
    label: "Role Authority",
    authorized: [/^src\/lib\/role-.*\.ts$/],
    surface: [/^src\/lib\/(?!role-).*\.server\.ts$/, /^src\/components\/.*\.tsx$/],
    rules: [
      { rule: "hardcoded-role-list", re: /\[\s*["'](admin|owner)["']\s*,\s*["'](user|member|cliente)["']/i, severity: "high" },
      { rule: "inline-role-permission", re: /role\s*===\s*["'](admin|owner)["']\s*\?/, severity: "medium" },
    ],
  },
];

function walk(dir: string, acc: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    if (f === "node_modules" || f === "__tests__" || f.startsWith(".")) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (TS.test(p)) acc.push(p);
  }
  return acc;
}

export type DomainReport = { domain: AuthorityDomain; filesScanned: number; violations: AuthorityViolation[] };

export function runAuthorityAudit(root = "src"): { reports: DomainReport[]; files: number } {
  const files = walk(root).map((f) => f.replace(/\\/g, "/"));
  const cache = new Map<string, string[]>();
  const read = (f: string) => {
    let l = cache.get(f);
    if (!l) { l = readFileSync(f, "utf8").split("\n"); cache.set(f, l); }
    return l;
  };
  const reports: DomainReport[] = [];
  for (const domain of DOMAINS) {
    const target = files.filter((f) => domain.surface.some((re) => re.test(f)) && !domain.authorized.some((re) => re.test(f)));
    const violations: AuthorityViolation[] = [];
    for (const f of target) {
      read(f).forEach((raw, i) => {
        const line = raw.trim();
        if (!line || line.startsWith("//") || line.startsWith("*") || line.startsWith("/*")) return;
        for (const r of domain.rules) {
          if (r.re.test(line)) {
            violations.push({
              domain: domain.id, code: `${domain.id.toUpperCase()}_AUTHORITY_VIOLATION`,
              file: f, line: i + 1, rule: r.rule, severity: r.severity, snippet: line.slice(0, 140),
            });
          }
        }
      });
    }
    reports.push({ domain, filesScanned: target.length, violations });
  }
  return { reports, files: files.length };
}

export function renderAuthorityReport(result: ReturnType<typeof runAuthorityAudit>): { text: string; ok: boolean } {
  const out: string[] = [];
  out.push("═══════════════════════════════════════════════════════════════");
  out.push("   NEXORA — AUTHORITY AUDIT (independente)");
  out.push("═══════════════════════════════════════════════════════════════");
  out.push(`arquivos no repositório: ${result.files} · domínios: ${result.reports.length}`);
  out.push("");
  let criticals = 0;
  for (const r of result.reports) {
    const crit = r.violations.filter((v) => v.severity === "critical");
    criticals += crit.length;
    out.push(`── ${r.domain.label} (${r.domain.id}) ──`);
    out.push(`  superfície: ${r.filesScanned} arquivos · violações: ${r.violations.length} (críticas ${crit.length})`);
    for (const v of r.violations.slice(0, 10)) out.push(`    [${v.severity}] ${v.rule} — ${v.file}:${v.line} :: ${v.snippet}`);
    if (r.violations.length > 10) out.push(`    … +${r.violations.length - 10}`);
    out.push(`  resultado: ${crit.length === 0 ? "PASSOU" : "FALHOU"}`);
    out.push("");
  }
  out.push(`VEREDITO AUTHORITY: ${criticals === 0 ? "APROVADO" : `REPROVADO (${criticals} críticas)`}`);
  return { text: out.join("\n"), ok: criticals === 0 };
}

if (import.meta.main) {
  const t0 = Date.now();
  const res = runAuthorityAudit("src");
  const { text, ok } = renderAuthorityReport(res);
  console.log(text);
  console.log(`tempo: ${((Date.now() - t0) / 1000).toFixed(2)}s`);
  if (!ok) process.exitCode = 1;
}
