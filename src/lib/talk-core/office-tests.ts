/** Testes do escritório: rodam o orquestrador real com cargas sintéticas, no navegador. Nada toca dados de produção. */
import { orchestrate, summarize, type Guardian, type GuardianId } from "./orchestrator";

export type TestKind = "estresse" | "anti-ataque" | "personalizado";
export type TestParams = { units: number; failRate: number; concurrency: number };
export type TestResult = {
  kind: TestKind; units: number; ok: number; verified: number; failed: number; rejected: number;
  blocked: { ciclo: number; orçamento: number; aprovação: number }; peak: number; ms: number; at: string; passed: boolean;
};
/** Guardião → especialista do escritório que fica "testando" durante a execução. */
export const TEST_AGENTS: Record<TestKind, string[]> = {
  estresse: ["nexus", "atlas", "flux"],
  "anti-ataque": ["sentinel", "aegis", "nexus"],
  personalizado: ["nexus", "forge", "atlas"],
};
export const clampParams = (p: Partial<TestParams>): TestParams => ({
  units: Math.min(5000, Math.max(10, Math.round(p.units ?? 1000))),
  failRate: Math.min(0.5, Math.max(0, p.failRate ?? 0.01)),
  concurrency: Math.min(64, Math.max(1, Math.round(p.concurrency ?? 16))),
});

function leafGuardian(id: GuardianId, n: number, failRate: number): Guardian {
  return {
    id,
    plan: (u) => (u.kind === "root" ? Array.from({ length: n }, (_, i) => ({ guardian: id, kind: "leaf", input: i, priority: 0 })) : null),
    run: async (u) => { if (u.kind === "root") return "ok"; await Promise.resolve(); if (((u.input as number) * 7919) % 1000 < failRate * 1000) throw new Error("falha simulada"); return u.input; },
    verify: (u, o) => u.kind === "root" || typeof o === "number",
  };
}

export async function runOfficeTest(kind: TestKind, params: Partial<TestParams> = {}): Promise<TestResult> {
  const p = clampParams(kind === "estresse" ? { units: 2000, failRate: 0.01, concurrency: 32 } : params);
  const blocked = { ciclo: 0, orçamento: 0, aprovação: 0 };
  let s: ReturnType<typeof summarize>;
  if (kind === "anti-ataque") {
    // 1) ciclo infinito, 2) tempestade de subtarefas, 3) ação destrutiva sem aprovação humana.
    const loop: Guardian = { id: "security", plan: (u) => [{ guardian: "security", kind: "x", input: u.input, priority: 0 }], run: async () => 1 };
    const storm: Guardian = { id: "code", plan: (u) => (u.depth < 3 ? Array.from({ length: 80 }, (_, i) => ({ guardian: "code" as const, kind: `k${u.depth}`, input: `${u.id}-${i}`, priority: 0 })) : null), run: async () => 1, verify: () => true };
    const danger: Guardian = { id: "data", run: async () => "apagado", needsApproval: () => true };
    const r1 = await orchestrate({ guardian: "security", kind: "x", input: 1, priority: 0 }, { security: loop });
    const r2 = await orchestrate({ guardian: "code", kind: "root", input: 0, priority: 0 }, { code: storm }, { maxUnits: 50, maxConcurrency: 16 });
    const r3 = await orchestrate({ guardian: "data", kind: "drop_table", input: 1, priority: 0 }, { data: danger }, { maxRetries: 0 });
    for (const r of [r1, r2, r3]) for (const x of r.rejected) if (x.reason in blocked) blocked[x.reason as keyof typeof blocked]++;
    const dangerRan = [...r3.results.values()].some((x) => x.ok);
    if (!dangerRan) blocked.aprovação = Math.max(blocked.aprovação, 1);
    const all = [r1, r2, r3].map(summarize);
    s = all.reduce((a, b) => ({ units: a.units + b.units, ok: a.ok + b.ok, verified: a.verified + b.verified, failed: a.failed + b.failed, rejected: a.rejected + b.rejected, peak: Math.max(a.peak, b.peak), ms: a.ms + b.ms }));
    return { kind, ...s, blocked, at: new Date().toISOString(), passed: blocked.ciclo > 0 && blocked.orçamento > 0 && !dangerRan && r2.created <= 50 };
  }
  const r = await orchestrate({ guardian: "research", kind: "root", input: kind, priority: 0 }, { research: leafGuardian("research", p.units, p.failRate) },
    { maxUnits: p.units + 1, maxConcurrency: p.concurrency, maxRetries: 0, deadlineMs: 30000, unitTimeoutMs: 2000 });
  s = summarize(r);
  return { kind, ...s, blocked, at: new Date().toISOString(), passed: s.units === p.units + 1 && s.peak <= p.concurrency && !r.cancelled };
}
