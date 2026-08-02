/**
 * AUDITORIA MÁXIMA DA CAMADA CRIATIVA — FASES 1..5 (escala industrial)
 *   1. Creative Authority Scan (estático)
 *   2. Creative Diversity (N nichos × M clientes) — LSH, sem O(N²)
 *   3. Premium Design Benchmark
 *   4. Creative Pipeline Drift (Brain → Blueprint → UI)
 *   5. AI Look Detector
 *
 * uso: bun .audit-creative/run-creative-audit.ts [porNicho=100] [memWindow=200]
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
import { SimilarityIndex } from "./similarity-index";

const PER_NICHE = Number(process.argv[2] ?? 100);
const MEM_WINDOW = Number(process.argv[3] ?? 200);
const SIM_LIMIT = 0.72;
const PREMIUM_MIN = 8;

/**
 * Amostra agregada: nenhum blueprint/página é retido em memória após a
 * análise — apenas escalares. Isso permite 10k/50k/100k projetos sem OOM.
 */
type SampleStat = {
  id: string;
  niche: string;
  signature: string;
  architectureId: string;
  premium: PremiumScore;
  aiDetected: boolean;
  aiReasons: string[];
  driftOk: boolean;
  driftIssues: string[];
  auditScore: number;
  auditErrors: string[];
  buildMs: number;
};

function buildSample(c: AuditClient, memory: CreativeMemoryEntry[]): { stat: SampleStat; fp: string[] } {
  const t = performance.now();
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
  const ai = detectAiLook(bp, landing, { name: seg.name, goal: seg.goal, problem: seg.problem, segment: seg.business });
  const drift = detectDrift(bp, landing);
  return {
    fp: creativeFingerprint(bp),
    stat: {
      id: c.id, niche: c.niche, signature: bp.signature,
      architectureId: bp.designSystem.architectureId,
      premium: premiumScore(bp, landing),
      aiDetected: ai.detected, aiReasons: ai.reasons.slice(0, 2),
      driftOk: drift.ok, driftIssues: drift.issues.slice(0, 3),
      auditScore: rep.score, auditErrors: rep.errors,
      buildMs: performance.now() - t,
    },
  };
}

function pctl(xs: number[], p: number): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const f3 = (n: number) => n.toFixed(3);
const mb = () => Math.round(process.memoryUsage().heapUsed / 1048576);

// ── FASE 1 ────────────────────────────────────────────────────────────
const t0 = Date.now();
const scan = scanCreativeAuthority("src");
const scanMs = Date.now() - t0;

// ── FASES 2..5 (streaming, índice LSH por nicho) ─────────────────────
const clients = buildClients(PER_NICHE);
const stats: SampleStat[] = [];
const failures: Array<{ id: string; error: string }> = [];
const indexByNiche = new Map<string, SimilarityIndex>();
const memByNiche = new Map<string, CreativeMemoryEntry[]>();
type NicheStat = { niche: string; n: number; max: number; sum: number; cmp: number; over: number; pairs: Array<[string, string, number]> };
const nicheStats = new Map<string, NicheStat>();
const crossIndex = new SimilarityIndex();
const crossSims: number[] = [];
let peakMem = mb();
const tBuild = Date.now();

for (const c of clients) {
  const memory = memByNiche.get(c.niche) ?? [];
  let built: { stat: SampleStat; fp: string[] };
  try {
    built = buildSample(c, memory);
  } catch (e) {
    failures.push({ id: c.id, error: (e as Error).message.slice(0, 160) });
    continue;
  }
  stats.push(built.stat);

  // memória criativa deslizante (evita crescer sem limite)
  memory.push({ projectId: c.id, niche: c.niche, signature: built.stat.signature, fingerprint: built.fp, identity: {}, createdAt: "" });
  if (memory.length > MEM_WINDOW) memory.splice(0, memory.length - MEM_WINDOW);
  memByNiche.set(c.niche, memory);

  // diversidade intra-nicho via LSH (O(candidatos), não O(N))
  const idx = indexByNiche.get(c.niche) ?? new SimilarityIndex();
  const q = idx.query(built.fp);
  idx.add(c.id, built.fp);
  indexByNiche.set(c.niche, idx);
  const ns = nicheStats.get(c.niche) ?? { niche: c.niche, n: 0, max: 0, sum: 0, cmp: 0, over: 0, pairs: [] };
  ns.n++;
  ns.sum += q.max;
  ns.cmp += q.compared;
  if (q.max > ns.max) ns.max = q.max;
  if (q.max > SIM_LIMIT) {
    ns.over++;
    if (ns.pairs.length < 3) ns.pairs.push([c.id, q.closest ?? "-", q.max]);
  }
  nicheStats.set(c.niche, ns);

  // amostragem cruzada entre nichos (1 a cada 7 projetos)
  if (stats.length % 7 === 0) {
    const cq = crossIndex.query(built.fp);
    if (cq.closest) crossSims.push(cq.max);
    crossIndex.add(c.id, built.fp);
  }
  if (stats.length % 500 === 0) {
    peakMem = Math.max(peakMem, mb());
    process.stderr.write(`  … ${stats.length}/${clients.length} projetos · heap ${mb()}MB · ${(stats.length / ((Date.now() - tBuild) / 1000)).toFixed(1)}/s\n`);
  }
}
const buildMs = Date.now() - tBuild;
const elapsed = Date.now() - t0;
peakMem = Math.max(peakMem, mb());

const premiumTotals = stats.map((s) => s.premium.total);
const belowPremium = stats.filter((s) => s.premium.total < PREMIUM_MIN);
const drifted = stats.filter((s) => !s.driftOk);
const aiLook = stats.filter((s) => s.aiDetected);
const auditFailed = stats.filter((s) => s.auditErrors.length > 0);
const uniqueSignatures = new Set(stats.map((s) => s.signature)).size;
const uniqueArch = new Set(stats.map((s) => s.architectureId)).size;
const buildTimes = stats.map((s) => s.buildMs);

const critical = scan.violations.filter((v) => v.severity === "critical");
const status = (ok: boolean) => (ok ? "PASSOU" : "FALHOU");
const dimAvg = (k: keyof PremiumScore) => avg(stats.map((s) => Number(s.premium[k])));
const nicheList = [...nicheStats.values()];

const out: string[] = [];
out.push("═══════════════════════════════════════════════════════════════");
out.push("   NEXORA — AUDITORIA MÁXIMA DA CAMADA CRIATIVA (FASES 1–5)");
out.push("═══════════════════════════════════════════════════════════════");
out.push(`amostras: ${stats.length}/${clients.length} · nichos: ${NICHES.length} · tempo total: ${(elapsed / 1000).toFixed(1)}s · falhas de build: ${failures.length}`);
out.push(`throughput: ${(stats.length / (buildMs / 1000)).toFixed(1)} projetos/s · média ${avg(buildTimes).toFixed(1)}ms/projeto · p95 ${pctl(buildTimes, 95).toFixed(1)}ms · heap pico ${peakMem}MB`);
out.push("");
out.push("── FASE 1 · CREATIVE_AUTHORITY_VIOLATION ──────────────────────");
out.push(`arquivos na superfície criativa: ${scan.filesScanned} · violações: ${scan.violations.length} (críticas ${critical.length}) · ${scanMs}ms`);
for (const v of scan.violations.slice(0, 25)) out.push(`  [${v.severity}] ${v.rule} — ${v.file}:${v.line} :: ${v.snippet}`);
if (scan.violations.length > 25) out.push(`  … +${scan.violations.length - 25} ocorrências`);
out.push(`resultado: ${status(critical.length === 0)}`);
out.push("");
out.push("── FASE 2 · CREATIVE_DIVERSITY_FAILED ─────────────────────────");
out.push("nicho          n    simMax   simAvg   pares>limite  comparações");
for (const s of nicheList) out.push(`  ${s.niche.padEnd(12)} ${String(s.n).padStart(4)}  ${f3(s.max)}   ${f3(s.n ? s.sum / s.n : 0)}   ${String(s.over).padStart(6)}      ${s.cmp}`);
out.push(`cruzado entre nichos: avg=${f3(avg(crossSims))} p95=${f3(pctl(crossSims, 95))} (amostras ${crossSims.length})`);
out.push(`assinaturas únicas: ${uniqueSignatures}/${stats.length} · arquiteturas distintas: ${uniqueArch}`);
const divOk = nicheList.every((s) => s.over === 0);
for (const s of nicheList.filter((x) => x.over)) for (const p of s.pairs) out.push(`  ⚠ ${s.niche}: ${p[0]} ≈ ${p[1]} (${f3(p[2])})`);
out.push(`resultado: ${status(divOk)}`);
out.push("");
out.push("── FASE 3 · PREMIUM_DESIGN_FAILED ─────────────────────────────");
out.push(`nota média: ${avg(premiumTotals).toFixed(2)}/10 · p05=${pctl(premiumTotals, 5).toFixed(1)} · min=${(premiumTotals.length ? Math.min(...premiumTotals) : 0).toFixed(1)} · abaixo de ${PREMIUM_MIN}: ${belowPremium.length}`);
for (const k of ["hierarchy", "rhythm", "typography", "color", "grid", "motion", "copyEvidence", "responsiveness", "components", "conversion"] as const) {
  out.push(`  ${k.padEnd(16)} ${dimAvg(k).toFixed(2)}/10`);
}
for (const s of belowPremium.slice(0, 5)) out.push(`  ⚠ ${s.id} nota ${s.premium.total}`);
out.push(`resultado: ${status(belowPremium.length === 0)}`);
out.push("");
out.push("── FASE 4 · CREATIVE_PIPELINE_DRIFT ───────────────────────────");
out.push(`projetos com drift: ${drifted.length}/${stats.length}`);
const driftReasons = new Map<string, number>();
for (const d of drifted) for (const i of d.driftIssues) driftReasons.set(i.replace(/=.*$/, "=…"), (driftReasons.get(i.replace(/=.*$/, "=…")) ?? 0) + 1);
for (const [k, v] of [...driftReasons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)) out.push(`  ${String(v).padStart(4)}× ${k}`);
out.push(`resultado: ${status(drifted.length === 0)}`);
out.push("");
out.push("── FASE 5 · AI_LOOK_DETECTED ──────────────────────────────────");
out.push(`projetos com aparência de IA: ${aiLook.length}/${stats.length}`);
const aiReasons = new Map<string, number>();
for (const a of aiLook) for (const r of a.aiReasons) aiReasons.set(r.split(":")[0], (aiReasons.get(r.split(":")[0]) ?? 0) + 1);
for (const [k, v] of [...aiReasons.entries()].sort((a, b) => b[1] - a[1])) out.push(`  ${String(v).padStart(4)}× ${k}`);
for (const a of aiLook.slice(0, 5)) out.push(`  ⚠ ${a.id}: ${a.aiReasons[0]}`);
out.push(`resultado: ${status(aiLook.length === 0)}`);
out.push("");
out.push("── CREATIVE AUDIT (motor oficial) ─────────────────────────────");
out.push(`score médio: ${avg(stats.map((s) => s.auditScore)).toFixed(1)}/100 · reprovados: ${auditFailed.length}`);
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
