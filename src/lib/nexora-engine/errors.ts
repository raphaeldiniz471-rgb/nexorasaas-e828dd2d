/**
 * NEXORA — SISTEMA DE ERROS ESTRUTURADOS DO MOTOR DE SITES.
 *
 * Nenhuma falha do motor pode desaparecer em `console.warn`. Todo problema
 * relevante é registrado com CÓDIGO, ESTÁGIO, CAUSA, SEVERIDADE, CONTEXTO e
 * RECUPERAÇÃO, e viaja no `EngineRun` até a observabilidade.
 *
 * Exemplo:
 *   SITE_GENERATION_DEGRADED  STAGE=RENDER
 *   CAUSE=UNSUPPORTED_COMPONENT  RECOVERY=FALLBACK_COMPONENT
 */

export type EngineStage =
  | "INPUT"
  | "INTERPRETATION"
  | "PLANNING"
  | "ARCHITECTURE"
  | "COMPOSITION"
  | "LAYOUT"
  | "RENDER"
  | "QA"
  | "REPAIR"
  | "PERSISTENCE"
  | "PUBLISH";

export type EngineErrorSeverity = "critical" | "warning" | "info";

export type EngineErrorRecord = {
  /** Código estável, usado em métricas. */
  code: string;
  stage: EngineStage;
  /** Causa raiz em linguagem técnica curta. */
  cause: string;
  severity: EngineErrorSeverity;
  /** O que o motor fez a respeito. */
  recovery: string;
  /** Dados mínimos para reproduzir (sem conteúdo sensível). */
  context: Record<string, string | number | boolean>;
  /** Requisito do cliente afetado, quando identificável. */
  requirement?: string;
};

let sink: EngineErrorRecord[] = [];

/** Zera o coletor no início de cada geração. */
export function beginEngineDiagnostics(): void {
  sink = [];
}

export function recordEngineError(record: EngineErrorRecord): EngineErrorRecord {
  sink.push(record);
  const line = `[nge][error] ${record.code} STAGE=${record.stage} CAUSE=${record.cause} RECOVERY=${record.recovery} ${JSON.stringify(record.context)}`;
  if (record.severity === "critical") console.error(line);
  else console.warn(line);
  return record;
}

export function engineErrors(): EngineErrorRecord[] {
  return [...sink];
}

export function engineErrorSummary(): {
  total: number;
  critical: number;
  byCode: Record<string, number>;
} {
  const byCode: Record<string, number> = {};
  for (const e of sink) byCode[e.code] = (byCode[e.code] ?? 0) + 1;
  return {
    total: sink.length,
    critical: sink.filter((e) => e.severity === "critical").length,
    byCode,
  };
}
