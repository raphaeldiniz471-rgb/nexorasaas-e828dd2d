import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(process.cwd(), "src");
const REMOVED = [
  "lib/site-orchestrator.server.ts",
  "lib/site-map-intelligence.server.ts",
  "lib/website-semantic-fallback.server.ts",
  "lib/website-section-layouts.server.ts",
];
const NAMES = ["site-orchestrator", "site-map-intelligence", "website-semantic-fallback", "website-section-layouts"];

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) sources(full, out);
    else if (/\.(ts|tsx)$/.test(name) && !full.endsWith("legacy-site-extinction.test.ts")) out.push(full);
  }
  return out;
}

describe("extinção do gerador antigo de sites", () => {
  it("os arquivos antigos não existem mais", () => {
    for (const file of REMOVED) expect(existsSync(join(ROOT, file)), file).toBe(false);
  });

  it("nenhum código importa os arquivos antigos", () => {
    const importers = sources(ROOT).filter((file) => {
      const text = readFileSync(file, "utf8");
      return NAMES.some((name) => new RegExp(`from\\s+["'][^"']*${name}|import\\(\\s*["'][^"']*${name}`).test(text));
    });
    expect(importers).toEqual([]);
  });

  it("o criador não gera página antiga nem HTML por IA externa quando o motor reprova", () => {
    const creator = readFileSync(join(ROOT, "lib/ai-builder.functions.ts"), "utf8");
    for (const legacy of ["buildSemanticSiteHtml", "repairSiteStructure", "aiGateway.generate", "runWithQualityGate", "motor atual mantido"]) {
      expect(creator.includes(legacy), legacy).toBe(false);
    }
    expect(creator).toMatch(/await refund\("Estorno · projeto não pôde ser montado"\);\s*throw new Error\(/);
  });
});
