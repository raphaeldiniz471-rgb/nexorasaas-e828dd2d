import { describe, expect, it } from "vitest";
import { buildHealthReport, diagnoseFailure, isReplaySafeWorkflow, planSelfHeal, shouldTripBreaker, summarizeHealth } from "../run-diagnosis";

const httpStep = (extra: Record<string, unknown>) => [{ id: "a", kind: "http_request", status: "error", ...extra }];
const GET = { steps: [{ id: "a", kind: "http_request", http: { method: "GET" } }] };
const POST = { steps: [{ id: "a", kind: "http_request", http: { method: "POST" } }] };

describe("diagnóstico de falhas", () => {
  it("401 é chave recusada, chegou ao serviço e não é passageira", () => {
    const d = diagnoseFailure({ steps: httpStep({ errorCode: "http_error", httpStatus: 401 }) });
    expect([d.category, d.delivery, d.transient]).toEqual(["credential", "sent", false]);
  });
  it("503 e 429 são passageiras", () => {
    expect(diagnoseFailure({ steps: httpStep({ errorCode: "http_error", httpStatus: 503 }) }).transient).toBe(true);
    expect(diagnoseFailure({ steps: httpStep({ errorCode: "http_error", httpStatus: 429 }) }).category).toBe("rate_limited");
  });
  it("falha de verificação do destino não enviou nada", () => {
    expect(diagnoseFailure({ steps: httpStep({ errorCode: "dns_unavailable" }) }).delivery).toBe("not_sent");
  });
  it("tempo esgotado deixa o resultado incerto", () => {
    expect(diagnoseFailure({ steps: httpStep({ errorCode: "timeout" }) }).delivery).toBe("uncertain");
  });
  it("falta de nível vem da mensagem e não é passageira", () => {
    const d = diagnoseFailure({ error: "Automação complexa exige o nível Plus." });
    expect([d.category, d.transient]).toEqual(["plan", false]);
  });
});

describe("autocorreção", () => {
  const transient = diagnoseFailure({ steps: httpStep({ errorCode: "http_error", httpStatus: 503 }) });
  const now = new Date("2026-11-26T12:00:00Z");
  it("só fluxos de leitura são repetíveis", () => {
    expect(isReplaySafeWorkflow(GET)).toBe(true);
    expect(isReplaySafeWorkflow(POST)).toBe(false);
    expect(isReplaySafeWorkflow({ steps: [...GET.steps, { id: "t", kind: "task" }] })).toBe(false);
  });
  it("tenta de novo em 2, 10 e 30 minutos e depois para", () => {
    const at = (attempt: number) => planSelfHeal({ diagnosis: transient, replaySafe: true, source: "schedule", attempt, now })?.retryAt;
    expect([at(1), at(2), at(3), at(4)]).toEqual(["2026-11-26T12:02:00.000Z", "2026-11-26T12:10:00.000Z", "2026-11-26T12:30:00.000Z", undefined]);
  });
  it("nunca repete envio, evento externo ou falha que exige ação", () => {
    expect(planSelfHeal({ diagnosis: transient, replaySafe: false, source: "schedule", attempt: 1, now })).toBeNull();
    expect(planSelfHeal({ diagnosis: transient, replaySafe: true, source: "webhook", attempt: 1, now })).toBeNull();
    const auth = diagnoseFailure({ steps: httpStep({ errorCode: "http_error", httpStatus: 401 }) });
    expect(planSelfHeal({ diagnosis: auth, replaySafe: true, source: "schedule", attempt: 1, now })).toBeNull();
  });
  it("disjuntor pausa após 6 falhas seguidas", () => {
    expect(shouldTripBreaker(Array(6).fill("error"))).toBe(true);
    expect(shouldTripBreaker(["error", "error", "error", "error", "error", "success"])).toBe(false);
    expect(shouldTripBreaker(Array(5).fill("error"))).toBe(false);
  });
});

describe("saúde", () => {
  const row = (status: string, ms = 100) => ({ automation_id: "x", status, created_at: "2026-11-26T12:00:00Z", output_json: { duration_ms: ms } });
  it("3 falhas seguidas = falhando", () => {
    expect(summarizeHealth([row("error"), row("error"), row("error"), row("success")]).state).toBe("failing");
  });
  it("uma falha recente = instável; tudo certo = saudável; sem dados = sem execuções", () => {
    expect(summarizeHealth([row("error"), ...Array(9).fill(row("success"))]).state).toBe("degraded");
    expect(summarizeHealth([row("success", 100), row("success", 300)])).toMatchObject({ state: "healthy", successRate: 1, avgMs: 200 });
    expect(summarizeHealth([]).state).toBe("idle");
  });
  it("relatório traz o diagnóstico da última falha", () => {
    const report = buildHealthReport([{ automation_id: "x", status: "error", error: "Serviço retornou HTTP 404; a chamada não foi repetida.", created_at: "2026-11-26T12:00:00Z" }]);
    expect(report.byAutomation["x"]?.lastFailure?.category).toBe("not_found");
  });
});
