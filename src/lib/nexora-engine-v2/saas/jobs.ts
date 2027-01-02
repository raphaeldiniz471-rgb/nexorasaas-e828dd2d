/**
 * Fila de jobs de SaaS (pura). Divide a criação em etapas curtas que cabem no limite de 30s:
 * cada chamada executa só o que couber no orçamento, salva o estado e devolve; o navegador
 * consulta de novo (polling). Falha do guardião volta à etapa com o diagnóstico (até 2 reparos).
 */
export type SaasStep = "enrich" | "plan" | "guard" | "schema" | "migrate" | "screens" | "images" | "shell" | "design" | "operate" | "repair" | "inspect" | "deliver" | "done" | "failed";
export const STEP_ORDER: SaasStep[] = ["enrich", "plan", "guard", "schema", "migrate", "screens", "images", "shell", "design", "operate", "repair", "inspect", "deliver", "done"];
/** Etapas de IA: cada uma ganha uma chamada HTTP só para ela (nunca duas IAs na mesma chamada de 30s). */
export const HEAVY_STEPS: SaasStep[] = ["enrich", "plan", "screens", "images", "shell", "design", "operate", "repair"];
/** Texto mostrado na tela de construção para cada etapa. */
export const STEP_LABEL: Record<SaasStep, string> = { enrich: "Entendendo o seu negócio", plan: "Projetando a estrutura do sistema", guard: "Conferindo regras e segurança", schema: "Montando o banco de dados", migrate: "Criando as tabelas", screens: "Organizando as telas", images: "Preparando as imagens", shell: "Compondo a identidade visual", design: "Conferindo cores e detalhes", operate: "Desenhando as telas de trabalho", repair: "Corrigindo a tela com a IA", inspect: "Testando o sistema antes da entrega", deliver: "Finalizando a entrega", done: "Pronto", failed: "Não foi possível concluir" };
export const STEP_BUDGET_MS = 20_000;
export const MAX_REPAIRS = 2;
/** Global wall-clock ceiling across every polling request for one job. */
export const MAX_JOB_DURATION_MS = 15 * 60_000;

export type SaasJob = {
  id: string; step: SaasStep; repairs: number; data: Record<string, unknown>;
  issues: string[]; startedAt: number; updatedAt: number;
};
export type StepResult = { ok: true; data?: Record<string, unknown>; /** Another independently checkpointed module, not a retry. */ again?: true } | { ok: false; issues: string[]; repairTo?: SaasStep; hold?: true; /** Waits for the browser (inspection): no repair is spent and the step is asked again later. */ wait?: true; data?: Record<string, unknown> };
export type StepRunner = (step: SaasStep, job: SaasJob) => Promise<StepResult>;

export function newJob(id: string, now: number, data: Record<string, unknown> = {}): SaasJob {
  return { id, step: "enrich", repairs: 0, data: { ...data, startedAt: data.startedAt ?? now }, issues: [], startedAt: now, updatedAt: now };
}

export function nextStep(s: SaasStep): SaasStep {
  const i = STEP_ORDER.indexOf(s);
  return i < 0 || i >= STEP_ORDER.length - 1 ? s : STEP_ORDER[i + 1];
}

/** Executa etapas enquanto houver orçamento; nunca começa etapa com menos de `minLeft` ms. */
export async function advanceJob(job: SaasJob, run: StepRunner, now: () => number, budget = STEP_BUDGET_MS, minLeft = 8_000, heavy: SaasStep[] = []): Promise<SaasJob> {
  if (job.data.planningHold) return job;
  const t0 = now();
  let j = { ...job };
  const startedAt = Number(j.data.startedAt ?? j.startedAt);
  if (Number.isFinite(startedAt) && t0 - startedAt >= MAX_JOB_DURATION_MS && j.step !== "deliver" && j.step !== "done" && j.step !== "failed") {
    j = { ...j, step: "deliver", data: { ...j.data, deadlineExceeded: true, deadlineReachedAt: t0 }, issues: [], updatedAt: t0 };
  }
  let first = true;
  while (j.step !== "done" && j.step !== "failed" && budget - (now() - t0) >= minLeft) {
    const elapsed = now() - startedAt;
    if (Number.isFinite(startedAt) && elapsed >= MAX_JOB_DURATION_MS && j.step !== "deliver") {
      j = { ...j, step: "deliver", data: { ...j.data, deadlineExceeded: true, deadlineReachedAt: now() }, issues: [], updatedAt: now() };
    }
    if (!first && heavy.includes(j.step)) break; // IA só roda no início da chamada: orçamento inteiro para ela
    first = false;
    const r = await run(j.step, j);
    if (!r.ok && r.wait) return { ...j, data: { ...j.data, ...r.data, awaiting: j.step }, updatedAt: now() };
    if (!r.ok && r.hold) return { ...j, issues: r.issues, data: { ...j.data, ...r.data }, updatedAt: now() };
    if (r.ok) j = { ...j, step: r.again ? j.step : nextStep(j.step), data: { ...j.data, ...(r.data ?? {}), awaiting: null }, issues: [] };
    else if (j.repairs < MAX_REPAIRS) j = { ...j, step: r.repairTo ?? j.step, repairs: j.repairs + 1, issues: r.issues };
    else j = { ...j, step: "failed", issues: r.issues };
    j.updatedAt = now();
    if (r.ok && r.again) break;
  }
  return j;
}

export function jobProgress(j: SaasJob): number {
  if (j.step === "done") return 100;
  const i = STEP_ORDER.indexOf(j.step);
  return i < 0 ? 0 : Math.round((i / (STEP_ORDER.length - 1)) * 100);
}
