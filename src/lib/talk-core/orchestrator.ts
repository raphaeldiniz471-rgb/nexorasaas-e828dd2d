// Orquestrador hierárquico do Nexora Talk Core (puro, sem I/O).
// Decompõe tarefas em unidades lógicas, delega a guardiões, executa com
// concorrência limitada, evita ciclos/recursão, reaproveita resultados e
// verifica antes de reportar sucesso. Unidades não ficam vivas: são criadas
// sob demanda e descartadas ao concluir.

export type GuardianId = "assistant" | "research" | "code" | "creative" | "data" | "security" | "automation";

export interface WorkUnit {
  id: string;
  rootId: string;
  parentId: string | null;
  guardian: GuardianId;
  kind: string;
  input: unknown;
  priority: number; // maior = antes
  depth: number;
  dependsOn?: string[];
}

export interface UnitResult { id: string; ok: boolean; verified: boolean; output?: unknown; error?: string; ms: number; attempts: number; cached?: boolean }

export interface Guardian {
  id: GuardianId;
  /** Opcional: divide a unidade em subunidades (autonomia de planejamento). */
  plan?: (u: WorkUnit) => Array<Omit<WorkUnit, "id" | "rootId" | "parentId" | "depth">> | null;
  run: (u: WorkUnit, signal: AbortSignal) => Promise<unknown>;
  /** Verificação obrigatória antes de declarar sucesso. */
  verify?: (u: WorkUnit, output: unknown) => boolean;
  /** Ações sensíveis/destrutivas: só rodam com aprovação humana explícita. */
  needsApproval?: (u: WorkUnit) => boolean;
}

export interface Limits {
  maxConcurrency: number;
  maxDepth: number;
  maxUnits: number; // orçamento por tarefa raiz (anti tempestade)
  unitTimeoutMs: number;
  maxRetries: number;
  deadlineMs: number;
  /** IDs de tipos aprovados por humano nesta execução. Nunca concedido pelo próprio core. */
  approvedKinds?: string[];
}

export const DEFAULT_LIMITS: Limits = { maxConcurrency: 4, maxDepth: 4, maxUnits: 200, unitTimeoutMs: 8000, maxRetries: 1, deadlineMs: 20000 };

export interface RunReport {
  rootId: string;
  results: Map<string, UnitResult>;
  created: number;
  rejected: Array<{ reason: string; kind: string }>;
  peakConcurrency: number;
  totalMs: number;
  cancelled: boolean;
}

const keyOf = (g: GuardianId, kind: string, input: unknown) => `${g}:${kind}:${JSON.stringify(input)}`;

export async function orchestrate(
  root: Omit<WorkUnit, "id" | "rootId" | "parentId" | "depth">,
  guardians: Partial<Record<GuardianId, Guardian>>,
  limits: Partial<Limits> = {},
  cache: Map<string, unknown> = new Map(),
  now: () => number = () => Date.now(),
): Promise<RunReport> {
  const L = { ...DEFAULT_LIMITS, ...limits };
  const start = now();
  const rootId = `t_${start.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const ctrl = new AbortController();
  const results = new Map<string, UnitResult>();
  const rejected: RunReport["rejected"] = [];
  const queue: WorkUnit[] = [];
  const seen = new Map<string, string>(); // dedupe por chave → id
  let created = 0, running = 0, peak = 0, seq = 0, dirty = false;
  const deadline = setTimeout(() => ctrl.abort(), L.deadlineMs);

  const add = (u: Omit<WorkUnit, "id" | "rootId" | "depth">, depth: number, lineage: string[]): string | null => {
    const k = keyOf(u.guardian, u.kind, u.input);
    if (lineage.includes(k)) { rejected.push({ reason: "ciclo", kind: u.kind }); return null; }
    if (depth > L.maxDepth) { rejected.push({ reason: "profundidade", kind: u.kind }); return null; }
    const dup = seen.get(k);
    if (dup) return dup;
    if (created >= L.maxUnits) { rejected.push({ reason: "orçamento", kind: u.kind }); return null; }
    if (!guardians[u.guardian]) { rejected.push({ reason: "guardião ausente", kind: u.kind }); return null; }
    const id = `${rootId}.${++seq}`;
    seen.set(k, id); created++;
    const unit: WorkUnit = { ...u, id, rootId, depth };
    (unit as WorkUnit & { lineage: string[] }).lineage = [...lineage, k];
    queue.push(unit); dirty = true;
    return id;
  };

  add({ ...root, parentId: null }, 0, []);

  const runOne = async (u: WorkUnit) => {
    const g = guardians[u.guardian];
    if (!g) return;
    const k = keyOf(u.guardian, u.kind, u.input);
    const t0 = now();
    if (g.needsApproval?.(u) && !(L.approvedKinds ?? []).includes(u.kind)) {
      results.set(u.id, { id: u.id, ok: false, verified: false, error: "requer aprovação humana", ms: 0, attempts: 0 }); return;
    }
    if (cache.has(k)) { results.set(u.id, { id: u.id, ok: true, verified: true, output: cache.get(k), ms: 0, attempts: 0, cached: true }); return; }
    let subs: ReturnType<NonNullable<Guardian["plan"]>> | undefined;
    try { subs = g.plan?.(u); } catch (e) {
      results.set(u.id, { id: u.id, ok: false, verified: false, error: `planejamento falhou: ${e instanceof Error ? e.message : String(e)}`, ms: now() - t0, attempts: 1 }); return;
    }
    if (subs?.length) {
      const lineage = (u as WorkUnit & { lineage: string[] }).lineage;
      const ids = subs.map((s) => add({ ...s, parentId: u.id }, u.depth + 1, lineage)).filter(Boolean) as string[];
      const res = { id: u.id, ok: ids.length > 0, verified: false, output: { delegated: ids }, ms: now() - t0, attempts: 1 };
      results.set(u.id, res);
      return;
    }
    let attempts = 0, err = "";
    while (attempts <= L.maxRetries && !ctrl.signal.aborted) {
      attempts++;
      try {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const out = await Promise.race([
          g.run(u, ctrl.signal),
          new Promise((_, rej) => { timer = setTimeout(() => rej(new Error("timeout")), L.unitTimeoutMs); }),
        ]).finally(() => clearTimeout(timer));
        let verified = false;
        try { verified = g.verify ? g.verify(u, out) : false; } catch { verified = false; }
        if (g.verify && !verified) { err = "falhou na verificação"; continue; }
        if (verified) cache.set(k, out);
        results.set(u.id, { id: u.id, ok: true, verified, output: out, ms: now() - t0, attempts });
        return;
      } catch (e) { err = e instanceof Error ? e.message : String(e); }
    }
    results.set(u.id, { id: u.id, ok: false, verified: false, error: ctrl.signal.aborted ? "cancelada" : err, ms: now() - t0, attempts });
  };

  const ready = (u: WorkUnit) => !u.dependsOn?.length || u.dependsOn.every((d) => results.has(d));
  await new Promise<void>((resolve) => {
    const pump = () => {
      if (ctrl.signal.aborted) {
        for (const u of queue.splice(0)) results.set(u.id, { id: u.id, ok: false, verified: false, error: "cancelada", ms: 0, attempts: 0 });
      }
      if (dirty) { queue.sort((a, b) => b.priority - a.priority); dirty = false; }
      while (running < L.maxConcurrency) {
        const i = queue.findIndex(ready);
        if (i < 0) break;
        const [u] = queue.splice(i, 1);
        const failedDep = (u.dependsOn ?? []).find((d) => results.get(d)?.ok === false);
        if (failedDep) { results.set(u.id, { id: u.id, ok: false, verified: false, error: "dependência falhou", ms: 0, attempts: 0 }); continue; }
        running++; peak = Math.max(peak, running);
        void runOne(u).catch((e) => { results.set(u.id, { id: u.id, ok: false, verified: false, error: String(e), ms: 0, attempts: 0 }); }).finally(() => { running--; pump(); });
      }
      if (running === 0) {
        if (queue.length) for (const u of queue.splice(0)) results.set(u.id, { id: u.id, ok: false, verified: false, error: "dependência inexistente", ms: 0, attempts: 0 });
        resolve();
      }
    };
    pump();
  });
  clearTimeout(deadline);
  return { rootId, results, created, rejected, peakConcurrency: peak, totalMs: now() - start, cancelled: ctrl.signal.aborted };
}

/** Decide estratégia: direto para tarefas simples, paralelo só com benefício. */
export function chooseStrategy(t: { subtasks: number; independent: boolean; cached: boolean }): "cache" | "direct" | "parallel" | "staged" {
  if (t.cached) return "cache";
  if (t.subtasks <= 1) return "direct";
  return t.independent ? "parallel" : "staged";
}

/** Resumo agregado para a interface (sem inflar números). */
export function summarize(r: RunReport) {
  let ok = 0, verified = 0, failed = 0;
  for (const x of r.results.values()) { if (x.ok) ok++; else failed++; if (x.verified) verified++; }
  return { units: r.created, ok, verified, failed, rejected: r.rejected.length, peak: r.peakConcurrency, ms: r.totalMs };
}
