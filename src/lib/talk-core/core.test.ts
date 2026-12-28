import { describe, it, expect, beforeEach } from "vitest";
import { finalizeVoiceTurn, toSpeech, actionStage } from "./core";
import { recordAiResult, aiPaused, aiHealth, __resetAiHealth } from "./gateway-health";

describe("toSpeech", () => {
  it("remove markdown, listas e links", () => {
    const s = toSpeech("## Título\n- **Cabral** chegou em 1500.\n- Veja [aqui](https://x.com) https://y.com");
    expect(s).not.toMatch(/[#*\[\]]|https?:/);
    expect(s).toContain("Cabral chegou em 1500.");
  });
  it("limita a 4 frases", () => {
    const s = toSpeech("Um. Dois. Três. Quatro. Cinco. Seis.");
    expect(s).toBe("Um. Dois. Três. Quatro.");
  });
});

describe("estágios de ação", () => {
  it("falha fica como tentativa, nunca confirmada", () => expect(actionStage({ ok: false })).toBe("attempted"));
  it("ok sem verificação é confirmada", () => expect(actionStage({ ok: true })).toBe("confirmed"));
});

describe("finalizeVoiceTurn", () => {
  it("sem resposta + sem créditos explica o motivo real", () => {
    const r = finalizeVoiceTurn({ reply: "Não encontrei uma resposta confiável.", intent: "sem_resposta", executed: [], aiHealth: "no_credits" });
    expect(r.reason).toBe("ai_no_credits");
    expect(r.speech).toMatch(/sem créditos/);
  });
  it("resposta normal passa limpa", () => {
    const r = finalizeVoiceTurn({ reply: "**Pedro Álvares Cabral**, em 1500.", intent: "conhecimento_geral", executed: [], aiHealth: "ok" });
    expect(r.speech).toBe("Pedro Álvares Cabral, em 1500.");
  });
  it("ação falha é anunciada", () => {
    const r = finalizeVoiceTurn({ reply: "Criei a tarefa.", intent: "criar_tarefa", executed: [{ ok: false }], aiHealth: "ok" });
    expect(r.speech).toMatch(/não consegui concluir essa ação.*ou você prefere/);
  });
});

describe("saúde do gateway", () => {
  beforeEach(() => __resetAiHealth());
  it("402 pausa por 5 minutos e depois libera", () => {
    recordAiResult(402, 0);
    expect(aiPaused(1000)).toBe(true);
    expect(aiPaused(5 * 60_000 + 1)).toBe(false);
    expect(aiHealth(5 * 60_000 + 1)).toBe("ok");
  });
  it("sucesso limpa a pausa", () => {
    recordAiResult(402, 0);
    recordAiResult("ok", 10);
    expect(aiPaused(20)).toBe(false);
  });
  it("403 é erro de acesso, não falta de créditos", () => {
    recordAiResult(403, 0);
    expect(aiHealth(10)).toBe("error");
    expect(aiPaused(10)).toBe(false);
  });
});
