/**
 * NEXORA — Auditoria: Documento Mestre = Única Fonte da Verdade.
 *
 * Verifica leituras diretas do prompt bruto (parseBriefing / extractLockedName /
 * extractUserProducts / applyUserBriefingLocks / detectNiche / detectSaasNiche /
 * regex sobre briefing) dentro do código de geração SaaS.
 *
 * Uso: `bun run src/lib/master-source-of-truth-audit.ts` ou importar em admin fn.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = "src/lib";

// Módulos que continuam podendo referenciar o prompt legado:
// (a) fluxos NÃO-SaaS (site/website builder) que não têm Documento Mestre;
// (b) fallback controlado do próprio Documento Mestre / copywriter.
// Qualquer outra leitura direta do prompt no pipeline SaaS é violação.
const ALLOWLIST = new Set<string>([
  "src/lib/master-document.server.ts",
  "src/lib/master-document.functions.ts",
  "src/lib/master-document-accessors.ts",
  "src/lib/master-source-of-truth-audit.ts",
  "src/lib/saas-landing-copywriter.server.ts", // parseBriefing só como fallback
  "src/lib/master-compliance-audit.server.ts", // parseBriefing só como fallback
  // Fluxo de websites (não-SaaS) — sem Documento Mestre por design:
  "src/lib/site-brain.server.ts",
  "src/lib/site-generator-local.functions.ts",
  "src/lib/niche-library.server.ts", // define detectNiche (biblioteca de conhecimento)
  "src/lib/saas-niche-blueprints.ts", // define detectNiche p/ presentation layer
  // Testes referenciam APIs legadas — validação separada:
]);

const IGNORE_PREFIX = ["src/lib/__tests__/"];

const PATTERNS: Array<{ id: string; re: RegExp; reason: string }> = [
  { id: "parseBriefing", re: /\bparseBriefing\s*\(/, reason: "leitura direta do prompt" },
  { id: "extractLockedName", re: /\bextractLockedName\s*\(/, reason: "regex sobre prompt" },
  { id: "extractUserProducts", re: /\bextractUserProducts\s*\(/, reason: "regex sobre prompt" },
  { id: "applyUserBriefingLocks", re: /\bapplyUserBriefingLocks\s*\(/, reason: "aplica dados extraídos do prompt" },
  { id: "detectSaasNiche(prompt)", re: /\bdetectSaasNiche\s*\(\s*prompt/, reason: "detecção de nicho pelo prompt" },
  { id: "detectNiche(prompt)", re: /\bdetectNiche\s*\(\s*prompt/, reason: "detecção de nicho pelo prompt" },
];

type Violation = { file: string; line: number; pattern: string; reason: string; snippet: string };

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(entry)) out.push(p);
  }
  return out;
}

export function auditMasterSourceOfTruth(): { ok: boolean; violations: Violation[] } {
  const files = walk(ROOT);
  const violations: Violation[] = [];
  for (const f of files) {
    const rel = f.replace(/\\/g, "/");
    if (ALLOWLIST.has(rel)) continue;
    if (IGNORE_PREFIX.some((p) => rel.startsWith(p))) continue;
    const src = readFileSync(f, "utf8");
    const lines = src.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const p of PATTERNS) {
        if (p.re.test(line)) {
          violations.push({
            file: rel,
            line: i + 1,
            pattern: p.id,
            reason: p.reason,
            snippet: line.trim().slice(0, 160),
          });
        }
      }
    }
  }
  return { ok: violations.length === 0, violations };
}

// Execução direta via `bun run`.
if (
  typeof process !== "undefined"
  && Array.isArray(process.argv)
  && process.argv[1]
  && process.argv[1].endsWith("master-source-of-truth-audit.ts")
) {
  const r = auditMasterSourceOfTruth();
  if (r.ok) {
    console.log("MASTER_SOURCE_OF_TRUTH=PASS (nenhuma leitura direta do prompt).");
  } else {
    console.log(`MASTER_SOURCE_OF_TRUTH=FAIL (${r.violations.length} violações):`);
    for (const v of r.violations) {
      console.log(`  ${v.file}:${v.line}  [${v.pattern}] ${v.reason}\n    → ${v.snippet}`);
    }
    process.exit(1);
  }
}
