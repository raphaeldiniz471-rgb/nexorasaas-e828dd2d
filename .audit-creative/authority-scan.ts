/**
 * FASE 1 — CREATIVE AUTHORITY SCAN (estático).
 * Detecta decisões criativas fora do Creative Brain / Creative Blueprint.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export type Violation = {
  code: "CREATIVE_AUTHORITY_VIOLATION";
  file: string;
  line: number;
  rule: string;
  severity: "critical" | "high" | "medium";
  snippet: string;
};

/** Arquivos autorizados a decidir criatividade. */
const AUTHORIZED = [
  "src/lib/creative-brain.server.ts",
  "src/lib/creative-blueprint.ts",
  "src/lib/creative-audit.server.ts",
  "src/lib/creative-memory.server.ts",
  "src/lib/design-architecture-engine.ts",
];

/** Superfície auditada: motores que materializam UI de projetos gerados. */
const SURFACE = [
  /^src\/lib\/.*(composer|render|landing|frontend-engine|dashboard-intelligence|copywriting|ui-).*\.tsx?$/,
  /^src\/components\/ai-builder\/system-render-engine\.tsx$/,
];

const RULES: Array<{ rule: string; re: RegExp; severity: Violation["severity"] }> = [
  { rule: "hardcoded-color", re: /#[0-9a-fA-F]{6}\b|\b(?:oklch|hsl|rgb)a?\(\s*\d/, severity: "critical" },
  { rule: "hardcoded-typeface", re: /\b(Inter|Sora|Manrope|Figtree|Fraunces|Space Grotesk|DM Sans|Epilogue|Karla|Archivo|Lora|IBM Plex|Poppins)\b/, severity: "critical" },
  { rule: "local-architecture-decision", re: /\b(decideArchitecture|personalizeArchitecture)\s*\(/, severity: "high" },
  { rule: "local-section-order", re: /sectionOrder\s*[:=]\s*\[/, severity: "high" },
  { rule: "local-radius-shadow-grid", re: /\b(radius|shadows|grid|motion)\s*[:=]\s*["'][a-z-]+["']/, severity: "medium" },
  { rule: "random-creative-choice", re: /Math\.random\s*\(/, severity: "critical" },
];

function walk(dir: string, acc: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    if (f === "node_modules" || f === "__tests__" || f.startsWith(".")) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.tsx?$/.test(p)) acc.push(p);
  }
  return acc;
}

export function scanCreativeAuthority(root = "src"): { violations: Violation[]; filesScanned: number } {
  const violations: Violation[] = [];
  const files = walk(root).map((f) => f.replace(/\\/g, "/"));
  const target = files.filter((f) => SURFACE.some((re) => re.test(f)) && !AUTHORIZED.includes(f));
  for (const f of target) {
    const lines = readFileSync(f, "utf8").split("\n");
    lines.forEach((raw, i) => {
      const line = raw.trim();
      if (!line || line.startsWith("//") || line.startsWith("*") || line.startsWith("/*")) return;
      for (const r of RULES) {
        if (r.re.test(line)) {
          violations.push({
            code: "CREATIVE_AUTHORITY_VIOLATION", file: f, line: i + 1,
            rule: r.rule, severity: r.severity, snippet: line.slice(0, 140),
          });
        }
      }
    });
  }
  return { violations, filesScanned: target.length };
}
