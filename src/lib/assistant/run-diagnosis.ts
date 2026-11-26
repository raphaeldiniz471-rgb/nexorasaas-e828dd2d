/**
 * Etapa 4 — diagnóstico, autocorreção e saúde das automações (puro, sem I/O).
 * Diagnóstico é determinístico a partir do código/HTTP da etapa: nada é inventado.
 */

export type DiagnosisCategory =
  | "credential" | "not_found" | "rate_limited" | "provider_unavailable" | "timeout" | "network"
  | "destination_check" | "blocked_destination" | "not_authorized" | "bad_request" | "redirect"
  | "response_unusable" | "plan" | "config_changed" | "history" | "workflow_invalid" | "internal";

/** Se a chamada chegou ao serviço externo: decide se repetir é seguro. */
export type Delivery = "not_sent" | "sent" | "uncertain";

export type RunDiagnosis = {
  category: DiagnosisCategory;
  title: string;
  explanation: string;
  fix: string;
  delivery: Delivery;
  /** Falha passageira: tentar de novo mais tarde pode resolver sem mudar nada. */
  transient: boolean;
};

type StepLike = { status?: unknown; errorCode?: unknown; httpStatus?: unknown; error?: unknown };

const D = (category: DiagnosisCategory, delivery: Delivery, transient: boolean, title: string, explanation: string, fix: string): RunDiagnosis =>
  ({ category, delivery, transient, title, explanation, fix });

function fromHttpStatus(status: number): RunDiagnosis {
  if (status === 401 || status === 403) return D("credential", "sent", false, "Chave recusada pelo serviço",
    `O serviço respondeu ${status}: a chave ou permissão da conexão não foi aceita.`, "Gere uma chave nova no serviço e atualize a conexão antes de reativar.");
  if (status === 404 || status === 410) return D("not_found", "sent", false, "Endereço não existe mais",
    `O serviço respondeu ${status}: o caminho chamado não foi encontrado.`, "Confira na documentação do serviço se o endereço mudou e recrie a integração.");
  if (status === 429) return D("rate_limited", "sent", true, "Limite de uso do serviço atingido",
    "O serviço pediu para esperar antes de novas chamadas (HTTP 429).", "Aguarde; se repetir sempre, diminua a frequência da automação.");
  if (status === 408 || status >= 500) return D("provider_unavailable", "sent", true, "Serviço fora do ar ou instável",
    `O serviço respondeu ${status}: o problema está do lado dele.`, "Aguarde a recuperação do serviço; se persistir, confira a página de status dele.");
  return D("bad_request", "sent", false, "Dados recusados pelo serviço",
    `O serviço respondeu ${status}: os dados enviados não estão no formato esperado.`, "Revise os campos da integração conforme a documentação do serviço.");
}

const BY_CODE: Record<string, RunDiagnosis> = {
  timeout: D("timeout", "uncertain", true, "Serviço demorou demais",
    "O tempo de espera acabou; não dá para saber se o serviço processou a chamada.", "Confira no serviço se a ação aconteceu antes de executar de novo."),
  connection_failed: D("network", "uncertain", true, "Conexão interrompida",
    "A conexão com o serviço falhou no meio do caminho.", "Confira no serviço se a ação aconteceu; depois tente novamente."),
  dns_unavailable: D("destination_check", "not_sent", true, "Destino não pôde ser verificado",
    "A verificação de segurança do endereço falhou; nada foi enviado ao serviço.", "Tente novamente em alguns minutos."),
  ssrf_blocked: D("blocked_destination", "not_sent", false, "Destino bloqueado por segurança",
    "O endereço aponta para uma rede privada ou reservada; nada foi enviado.", "Use um endereço público HTTPS do serviço."),
  connection_denied: D("not_authorized", "not_sent", false, "Destino não autorizado na conexão",
    "A conexão salva não autoriza esse endereço ou essa ação; nada foi enviado.", "Recrie a integração autorizando o destino correto."),
  connection_unavailable: D("not_authorized", "not_sent", false, "Conexão não encontrada",
    "A conexão usada por esta automação foi removida da sua conta; nada foi enviado.", "Recrie a integração com uma conexão nova."),
  credential_unavailable: D("credential", "not_sent", false, "Chave indisponível",
    "A chave guardada não pôde ser lida com segurança; nada foi enviado.", "Cadastre a chave novamente na integração."),
  redirect_blocked: D("redirect", "sent", false, "Serviço tentou redirecionar",
    "O serviço respondeu com um redirecionamento, que é bloqueado por segurança.", "Use o endereço final indicado na documentação do serviço."),
  request_too_large: D("bad_request", "not_sent", false, "Dados grandes demais",
    "O conteúdo a enviar passou do limite permitido; nada foi enviado.", "Reduza os dados enviados pela automação."),
  response_too_large: D("response_unusable", "sent", false, "Resposta grande demais",
    "O serviço recebeu a chamada, mas a resposta passou do limite de leitura.", "Peça menos dados (filtros ou paginação) na chamada."),
  unsupported_response: D("response_unusable", "sent", false, "Resposta em formato não suportado",
    "O serviço recebeu a chamada, mas respondeu um arquivo em vez de texto ou JSON.", "Use um endereço do serviço que responda JSON."),
  invalid_json: D("response_unusable", "sent", false, "Resposta inválida do serviço",
    "O serviço recebeu a chamada, mas a resposta veio corrompida.", "Confira no serviço se a ação aconteceu antes de repetir."),
};

const BY_MESSAGE: Array<[RegExp, RunDiagnosis]> = [
  [/n[ií]vel (plus|m[ée]dio)|exige[m]? o n[ií]vel|exigem plus/i, D("plan", "not_sent", false, "Plano atual não permite",
    "Esta automação precisa de um nível do Assistente que sua conta não tem agora; nada foi executado.", "Ative o nível necessário em Planos e reative a automação.")],
  [/workflow inv[aá]lido|configura[cç][aã]o inv[aá]lida/i, D("workflow_invalid", "not_sent", false, "Configuração da automação inválida",
    "As etapas salvas não passaram na validação; nada foi executado.", "Recrie a automação pelo chat ou pelo formulário.")],
  [/conclu[ií]da, mas/i, D("history", "sent", false, "Resultado não confirmado",
    "A ação externa terminou, mas o registro dela não foi confirmado.", "Confira no serviço o que aconteceu antes de reativar.")],
  [/hist[oó]rico indispon[ií]vel/i, D("history", "not_sent", true, "Histórico indisponível",
    "Não foi possível confirmar execuções anteriores, então nada foi enviado.", "Tente novamente em alguns minutos.")],
  [/alterad|pausada ou j[aá] em execu|vers[aã]o da automa|aquisi[cç][aã]o n[aã]o confirmada/i, D("config_changed", "not_sent", false, "Automação mudou durante a execução",
    "A automação foi editada, pausada ou já estava rodando; esta execução foi descartada.", "Abra a automação, confira o estado e execute de novo se quiser.")],
];

const INTERNAL = D("internal", "uncertain", false, "Falha interna na execução",
  "Uma etapa interna não terminou.", "Execute de novo; se repetir, recrie a automação.");

/** Diagnóstico da falha: primeiro pela etapa que falhou, depois pela mensagem. */
export function diagnoseFailure(input: { error?: string | null; steps?: unknown }): RunDiagnosis {
  const steps = Array.isArray(input.steps) ? (input.steps as StepLike[]) : [];
  const failed = steps.find((s) => s && s.status === "error" && (typeof s.errorCode === "string" || typeof s.httpStatus === "number"));
  if (failed) {
    if (failed.errorCode === "http_error" && typeof failed.httpStatus === "number") return fromHttpStatus(failed.httpStatus);
    const known = typeof failed.errorCode === "string" ? BY_CODE[failed.errorCode] : undefined;
    if (known) return known;
    if (typeof failed.httpStatus === "number") return fromHttpStatus(failed.httpStatus);
  }
  const text = [input.error, ...steps.map((s) => (typeof s?.error === "string" ? s.error : ""))].filter(Boolean).join(" ");
  for (const [pattern, diagnosis] of BY_MESSAGE) if (pattern.test(text)) return diagnosis;
  const status = /HTTP (\d{3})/.exec(text)?.[1];
  if (status) return fromHttpStatus(Number(status));
  if (/tempo de conex[aã]o esgotado/i.test(text)) return BY_CODE["timeout"]!;
  return INTERNAL;
}

/** Repetir o fluxo inteiro só é seguro se nenhuma etapa grava ou envia algo. */
export function isReplaySafeWorkflow(def: unknown): boolean {
  const steps = (def as { steps?: unknown } | null)?.steps;
  if (!Array.isArray(steps) || !steps.length) return false;
  return steps.every((raw) => {
    const s = raw as { kind?: unknown; http?: { method?: unknown } };
    if (s.kind === "validate" || s.kind === "generate") return true;
    return s.kind === "http_request" && s.http?.method === "GET";
  });
}

export const SELF_HEAL_BACKOFF_MINUTES = [2, 10, 30] as const;

/**
 * Autocorreção de integrações externas: nova tentativa automática só quando a
 * falha é passageira, o fluxo é apenas de leitura e não veio de um evento
 * externo (o conteúdo do evento já foi descartado). `attempt` começa em 1.
 */
export function planSelfHeal(input: { diagnosis: RunDiagnosis; replaySafe: boolean; source: string; attempt: number; now?: Date }): { retryAt: string; attempt: number } | null {
  if (input.source === "webhook" || !input.replaySafe || !input.diagnosis.transient) return null;
  const minutes = SELF_HEAL_BACKOFF_MINUTES[input.attempt - 1];
  if (minutes === undefined) return null;
  const now = input.now ?? new Date();
  return { retryAt: new Date(now.getTime() + minutes * 60_000).toISOString(), attempt: input.attempt };
}

/** Rotinas internas não repetem falhas que só mudam com ação do usuário. */
/** Explanations may already say whether anything reached the service. */
export function mentionsDelivery(d: RunDiagnosis): boolean {
  return /nada foi enviado|n[aã]o d[aá] para saber|recebeu a chamada/i.test(d.explanation);
}

export function isPermanentFailure(d: RunDiagnosis): boolean {
  return d.category === "plan" || d.category === "workflow_invalid";
}

export const BREAKER_FAILURES = 6;

/** Disjuntor: pausa uma rotina que falhou nas últimas N execuções seguidas. */
export function shouldTripBreaker(latestStatuses: readonly string[]): boolean {
  return latestStatuses.length >= BREAKER_FAILURES && latestStatuses.slice(0, BREAKER_FAILURES).every((s) => s === "error");
}

// ------------------------------------------------------------------ saúde

export type HealthState = "healthy" | "degraded" | "failing" | "idle";
export type HealthSummary = {
  total: number; succeeded: number; failed: number;
  successRate: number | null; avgMs: number | null;
  consecutiveFailures: number; lastSuccessAt: string | null;
  state: HealthState;
};
export type RunRow = { automation_id: string; status: string; error?: string | null; output_json?: unknown; created_at: string };
export type HealthReport = {
  overall: HealthSummary;
  byAutomation: Record<string, HealthSummary & { lastFailure: RunDiagnosis | null; nextHealAt: string | null }>;
};

/** `runs` em ordem do mais recente para o mais antigo. */
export function summarizeHealth(runs: readonly RunRow[]): HealthSummary {
  const finished = runs.filter((r) => r.status === "success" || r.status === "error");
  const succeeded = finished.filter((r) => r.status === "success").length;
  const failed = finished.length - succeeded;
  let consecutiveFailures = 0;
  for (const r of finished) { if (r.status !== "error") break; consecutiveFailures++; }
  const durations = finished.map((r) => (r.output_json as { duration_ms?: unknown } | null)?.duration_ms).filter((v): v is number => typeof v === "number" && v >= 0);
  const successRate = finished.length ? succeeded / finished.length : null;
  const state: HealthState = !finished.length ? "idle"
    : consecutiveFailures >= 3 || (finished.length >= 3 && (successRate ?? 1) < 0.5) ? "failing"
    : consecutiveFailures > 0 || (successRate ?? 1) < 0.9 ? "degraded" : "healthy";
  return {
    total: finished.length, succeeded, failed, successRate,
    avgMs: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
    consecutiveFailures, lastSuccessAt: finished.find((r) => r.status === "success")?.created_at ?? null, state,
  };
}

function storedDiagnosis(r: RunRow): RunDiagnosis {
  const d = (r.output_json as { diagnosis?: Partial<RunDiagnosis> } | null)?.diagnosis;
  return d && typeof d.title === "string" && typeof d.category === "string" ? (d as RunDiagnosis) : diagnoseFailure({ error: r.error ?? null });
}

export function runDiagnosis(r: RunRow): RunDiagnosis | null {
  return r.status === "error" ? storedDiagnosis(r) : null;
}

export function buildHealthReport(runs: readonly RunRow[]): HealthReport {
  const grouped = new Map<string, RunRow[]>();
  for (const r of runs) grouped.set(r.automation_id, [...(grouped.get(r.automation_id) ?? []), r]);
  const byAutomation: HealthReport["byAutomation"] = {};
  for (const [id, list] of grouped) {
    const latest = list[0];
    const heal = (latest?.output_json as { self_heal?: { retry_at?: unknown } } | null)?.self_heal?.retry_at;
    byAutomation[id] = {
      ...summarizeHealth(list),
      lastFailure: latest && latest.status === "error" ? storedDiagnosis(latest) : null,
      nextHealAt: latest?.status === "error" && typeof heal === "string" ? heal : null,
    };
  }
  return { overall: summarizeHealth(runs), byAutomation };
}
