/**
 * AUDITORIA MÁXIMA DA CAMADA CRIATIVA — FASES 1..5
 *   1. Creative Authority Scan (estático)
 *   2. Creative Diversity (10 nichos × N clientes)
 *   3. Premium Design Benchmark
 *   4. Creative Pipeline Drift (Brain → Blueprint → UI)
 *   5. AI Look Detector
 *
 * uso: bun .audit-creative/run-creative-audit.ts [porNicho=100]
 */
import { buildMasterDocumentFromAnswers } from "../src/lib/master-document.server";
import { buildArchitectureFromMaster } from "../src/lib/project-architect-brain.server";
import { buildFeatureModules } from "../src/lib/feature-engine.server";
import { buildBusinessManifests } from "../src/lib/business-rules-engine.server";
import { buildFrontendManifest } from "../src/lib/frontend-engine.server";
import { composeUI } from "../src/lib/ui-composer.server";
import { detectNiche } from "../src/lib/niche-library.server";
import { runCreativeBrain } from "../src/lib/creative-brain.server";
import { auditCreativeBlueprint } from "../src/lib/creative-audit.server";
import { creativeFingerprint, type CreativeBlueprint } from "../src/lib/creative-blueprint";
import type { CreativeMemoryEntry } from "../src/lib/creative-memory.server";
import { scanCreativeAuthority } from "./authority-scan";
import { premiumScore, detectAiLook, detectDrift, type Page, type PremiumScore } from "./analyzers";
import { buildClients, NICHES, type AuditClient } from "./clients";

const PER_NICHE = Number(process.argv[2] ?? 100);
const SIM_LIMIT = 0.72;
const PREMIUM_MIN = 8;

const jac = (a: string[], b: string[]) => {
  const A = new Set(a), B = new Set(b);
  let i = 0; for (const x of A) if (B.has(x)) i++;
  const u = new Set([...A, ...B]).size;
  return u ? i / u : 0;
};

type Sample = {
  client: AuditClient;
  bp: CreativeBlueprint;
  fp: string[];
  landing: Page | null;
  premium: PremiumScore;
  ai: ReturnType<typeof detectAiLook>;
  drift: ReturnType<typeof detectDrift>;
  auditScore: number;
  auditErrors: string[];
};

function buildSample(c: AuditClient, memory: CreativeMemoryEntry[]): Sample {
  const md = buildMasterDocumentFromAnswers(c.answers);
  const seed = c.id.split("").reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const arch = buildArchitectureFromMaster(md, seed);
  const features = buildFeatureModules(md, arch);
  const business = buildBusinessManifests(md, arch, features);
  const frontend = buildFrontendManifest(md, arch, features, business, null);
  const entities = (arch as unknown as { entities: Array<Record<string, unknown>> }).entities.map((e) => ({
    name: (e.name ?? e) as string, label: (e.label ?? e.name ?? e) as string,
    fields: (e.fields as unknown[]) ?? [{ name: "nome", type: "string" }], relations: [],
  }));
  const identity = (md as unknown as { identity: Record<string, string> }).identity;
  const spec: Record<string, unknown> = {
    projectId: c.id, systemType: "saas",
    intention: { goal: identity.goal, audience: identity.audience, business: identity.business, summary: identity.description, niche: identity.niche },
    entities, states: [], flows: [], seed: [],
    roles: (arch as unknown as { roles: unknown }).roles, permissions: [],
    modules: (arch as unknown as { modules: string[] }).modules.map((name) => ({ name, entities: [], routes: [] })),
    pages: [], routes: [], components: [], navigation: [], integrations: [],
    masterDocument: md, architecture: arch, featureModules: features, businessRules: business, frontend,
    blueprint: { pages: [] },
  };
  const pack = detectNiche(`${identity.description} ${identity.audience}`) ?? undefined;
  const bp = runCreativeBrain({ spec, category: "saas", nicheSlug: c.niche, variant: c.id, memory });
  (spec as { creativeBlueprint?: CreativeBlueprint }).creativeBlueprint = bp;
  const out = composeUI(spec, "saas", pack as never, c.id) as unknown as { blueprint: { pages: Page[] } };
  const landing = out.blueprint.pages.find((p) => p.slug === "home") ?? null;
  const rep = auditCreativeBlueprint(bp, memory);
  const seg = c.answers as unknown as { business: string; goal: string; problem: string; name: string };
  return {
    client: c, bp, fp: creativeFingerprint(bp), landing,
    premium: premiumScore(bp, landing),
    ai: detectAiLook(bp, landing, { name: seg.name, goal: seg.goal, problem: seg.problem, segment: seg.business }),
    drift: detectDrift(bp, landing),
    auditScore: rep.score, auditErrors: rep.errors,
  };
}

function pctl(xs: number[], p: number): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const f3 = (n: number) => n.toFixed(3);

// ── FASE 1 ────────────────────────────────────────────────────────────
const t0 = Date.now();
const scan = scanCreativeAuthority("src");

// ── FASES 2..5 ────────────────────────────────────────────────────────
const clients = buildClients(PER_NICHE);
const samples: Sample[] = [];
const failures: Array<{ id: string; error: string }> = [];
for (const c of clients) {
  const memory: CreativeMemoryEntry[] = samples
    .filter((s) => s.client.niche === c.niche)
    .slice(-400)
    .map((s) => ({ projectId: s.client.id, niche: s.client.niche, signature: s.bp.signature, fingerprint: s.fp, identity: {}, createdAt: "" }));
  try {
    samples.push(buildSample(c, memory));
  } catch (e) {
    failures.push({ id: c.id, error: (e as Error).message.slice(0, 160) });
  }
}
const elapsed = Date.now() - t0;

// diversidade intra-nicho
type NicheStat = { niche: string; n: number; max: number; avg: number; over: number; pairs: Array<[string, string, number]> };
const nicheStats: NicheStat[] = [];
for (const n of NICHES) {
  const g = samples.filter((s) => s.client.niche === n.slug);
  const sims: number[] = [];
  const worst: Array<[string, string, number]> = [];
  for (let i = 0; i < g.length; i++) {
    for (let j = i + 1; j < g.length; j++) {
      const v = jac(g[i].fp, g[j].fp);
      sims.push(v);
      if (v > SIM_LIMIT) worst.push([g[i].client.id, g[j].client.id, v]);
    }
  }
  nicheStats.push({ niche: n.slug, n: g.length, max: sims.length ? Math.max(...sims) : 0, avg: avg(sims), over: worst.length, pairs: worst.slice(0, 3) });
}
// diversidade global (amostra cruzada entre nichos)
const cross: number[] = [];
for (let i = 0; i < samples.length; i += 7) {
  for (let j = i + 1; j < samples.length; j += 11) {
    if (samples[i].client.niche !== samples[j].client.niche) cross.push(jac(samples[i].fp, samples[j].fp));
  }
}

const premiumTotals = samples.map((s) => s.premium.total);
const belowPremium = samples.filter((s) => s.premium.total < PREMIUM_MIN);
const drifted = samples.filter((s) => !s.drift.ok);
const aiLook = samples.filter((s) => s.ai.detected);
const auditFailed = samples.filter((s) => s.auditErrors.length > 0);
const uniqueSignatures = new Set(samples.map((s) => s.bp.signature)).size;
const uniqueArch = new Set(samples.map((s) => s.bp.designSystem.architectureId)).size;

const critical = scan.violations.filter((v) => v.severity === "critical");
const status = (ok: boolean) => (ok ? "PASSOU" : "FALHOU");

const dimAvg = (k: keyof PremiumScore) => avg(samples.map((s) => Number(s.premium[k])));

const out: string[] = [];
out.push("═══════════════════════════════════════════════════════════════");
out.push("   NEXORA — AUDITORIA MÁXIMA DA CAMADA CRIATIVA (FASES 1–5)");
out.push("═══════════════════════════════════════════════════════════════");
out.push(`amostras: ${samples.length}/${clients.length} · nichos: ${NICHES.length} · tempo: ${(elapsed / 1000).toFixed(1)}s · falhas de build: ${failures.length}`);
out.push("");
out.push("── FASE 1 · CREATIVE_AUTHORITY_VIOLATION ──────────────────────");
out.push(`arquivos na superfície criativa: ${scan.filesScanned} · violações: ${scan.violations.length} (críticas ${critical.length})`);
for (const v of scan.violations.slice(0, 25)) out.push(`  [${v.severity}] ${v.rule} — ${v.file}:${v.line} :: ${v.snippet}`);
if (scan.violations.length > 25) out.push(`  … +${scan.violations.length - 25} ocorrências`);
out.push(`resultado: ${status(critical.length === 0)}`);
out.push("");
out.push("── FASE 2 · CREATIVE_DIVERSITY_FAILED ─────────────────────────");
out.push("nicho          n    simMax   simAvg   pares>limite");
for (const s of nicheStats) out.push(`  ${s.niche.padEnd(12)} ${String(s.n).padStart(3)}   ${f3(s.max)}   ${f3(s.avg)}   ${s.over}`);
out.push(`cruzado entre nichos: avg=${f3(avg(cross))} p95=${f3(pctl(cross, 95))}`);
out.push(`assinaturas únicas: ${uniqueSignatures}/${samples.length} · arquiteturas distintas: ${uniqueArch}`);
const divOk = nicheStats.every((s) => s.over === 0);
for (const s of nicheStats.filter((x) => x.over)) for (const p of s.pairs) out.push(`  ⚠ ${s.niche}: ${p[0]} ≈ ${p[1]} (${f3(p[2])})`);
out.push(`resultado: ${status(divOk)}`);
out.push("");
out.push("── FASE 3 · PREMIUM_DESIGN_FAILED ─────────────────────────────");
out.push(`nota média: ${avg(premiumTotals).toFixed(2)}/10 · p05=${pctl(premiumTotals, 5).toFixed(1)} · min=${Math.min(...premiumTotals).toFixed(1)} · abaixo de ${PREMIUM_MIN}: ${belowPremium.length}`);
for (const k of ["hierarchy", "rhythm", "typography", "color", "grid", "motion", "copyEvidence", "responsiveness", "components", "conversion"] as const) {
  out.push(`  ${k.padEnd(16)} ${dimAvg(k).toFixed(2)}/10`);
}
for (const s of belowPremium.slice(0, 5)) out.push(`  ⚠ ${s.client.id} nota ${s.premium.total}`);
out.push(`resultado: ${status(belowPremium.length === 0)}`);
out.push("");
out.push("── FASE 4 · CREATIVE_PIPELINE_DRIFT ───────────────────────────");
out.push(`projetos com drift: ${drifted.length}/${samples.length}`);
const driftReasons = new Map<string, number>();
for (const d of drifted) for (const i of d.drift.issues) driftReasons.set(i.replace(/=.*$/, "=…"), (driftReasons.get(i.replace(/=.*$/, "=…")) ?? 0) + 1);
for (const [k, v] of [...driftReasons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)) out.push(`  ${String(v).padStart(4)}× ${k}`);
out.push(`resultado: ${status(drifted.length === 0)}`);
out.push("");
out.push("── FASE 5 · AI_LOOK_DETECTED ──────────────────────────────────");
out.push(`projetos com aparência de IA: ${aiLook.length}/${samples.length}`);
const aiReasons = new Map<string, number>();
for (const a of aiLook) for (const r of a.ai.reasons) aiReasons.set(r.split(":")[0], (aiReasons.get(r.split(":")[0]) ?? 0) + 1);
for (const [k, v] of [...aiReasons.entries()].sort((a, b) => b[1] - a[1])) out.push(`  ${String(v).padStart(4)}× ${k}`);
for (const a of aiLook.slice(0, 5)) out.push(`  ⚠ ${a.client.id}: ${a.ai.reasons[0]}`);
out.push(`resultado: ${status(aiLook.length === 0)}`);
out.push("");
out.push("── CREATIVE AUDIT (motor oficial) ─────────────────────────────");
out.push(`score médio: ${avg(samples.map((s) => s.auditScore)).toFixed(1)}/100 · reprovados: ${auditFailed.length}`);
const errCount = new Map<string, number>();
for (const s of auditFailed) for (const e of s.auditErrors) errCount.set(e.split(":")[0], (errCount.get(e.split(":")[0]) ?? 0) + 1);
for (const [k, v] of [...errCount.entries()].sort((a, b) => b[1] - a[1])) out.push(`  ${String(v).padStart(4)}× ${k}`);
if (failures.length) {
  out.push("");
  out.push("── FALHAS DE BUILD ────────────────────────────────────────────");
  for (const f of failures.slice(0, 10)) out.push(`  ${f.id}: ${f.error}`);
}
const approved = critical.length === 0 && divOk && belowPremium.length === 0 && drifted.length === 0 && aiLook.length === 0 && auditFailed.length === 0 && failures.length === 0;
out.push("");
out.push("═══════════════════════════════════════════════════════════════");
out.push(`VEREDITO FINAL: ${approved ? "APROVADO" : "REPROVADO"}`);
out.push("═══════════════════════════════════════════════════════════════");

console.log(out.join("\n"));
if (!approved) process.exitCode = 1;
