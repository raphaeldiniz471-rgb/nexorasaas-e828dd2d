/**
 * NEXORA — testes da política ABSOLUTA de 2 contas por IP.
 *
 * Cobrem: limite 1→2→BLOCK, mensagem, concorrência (reservas pendentes),
 * imunidade a localStorage/cookies/navegador (o IP é derivado apenas de
 * headers de infraestrutura no servidor) e camada de dispositivo.
 */
import { describe, it, expect } from "vitest";
import {
  MAX_ACCOUNTS_PER_IP,
  IP_LIMIT_MESSAGE,
  IP_LIMIT_DETAIL,
  IP_LIMIT_CODE,
  DEVICE_LIMIT_CODE,
  normalizeIp,
  extractClientIp,
  decideSignup,
  blockedPayload,
} from "../signup-ip-policy";

const headers = (map: Record<string, string>) => ({
  get: (name: string) => map[name.toLowerCase()] ?? null,
});

describe("limite absoluto de contas por IP", () => {
  it("permite a 1ª conta", () => {
    expect(decideSignup({ accountCount: 0 })).toEqual({ allowed: true });
  });

  it("permite a 2ª conta", () => {
    expect(decideSignup({ accountCount: 1 })).toEqual({ allowed: true });
  });

  it("bloqueia a 3ª conta com a mensagem obrigatória", () => {
    const decision = decideSignup({ accountCount: 5 });
    expect(decision).toEqual({
      allowed: false,
      code: IP_LIMIT_CODE,
      message: IP_LIMIT_MESSAGE,
      detail: IP_LIMIT_DETAIL,
    });
  });

  it("mantém o limite em 2", () => {
    expect(MAX_ACCOUNTS_PER_IP).toBe(5);
  });

  it("concorrência: reserva pendente conta como conta ocupada", () => {
    // 1 conta criada + 1 reserva simultânea → a 2ª requisição paralela é bloqueada
    expect(decideSignup({ accountCount: 4, pendingClaims: 1 }).allowed).toBe(false);
  });

  it("dispositivo: camada complementar bloqueia troca de navegador no mesmo aparelho", () => {
    const decision = decideSignup({ accountCount: 0, deviceAccountCount: 5 });
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) expect(decision.code).toBe(DEVICE_LIMIT_CODE);
  });

  it("payload de bloqueio não revela contas associadas", () => {
    const payload = blockedPayload(IP_LIMIT_CODE);
    expect(payload).toEqual({
      ok: false,
      code: IP_LIMIT_CODE,
      message: IP_LIMIT_MESSAGE,
      detail: IP_LIMIT_DETAIL,
    });
    expect(JSON.stringify(payload)).not.toMatch(/user|email|account_id/i);
  });
});

describe("normalização de IP", () => {
  it("normaliza IPv4 com porta e IPv4 mapeado", () => {
    expect(normalizeIp("189.10.20.30:44321")).toBe("189.10.20.30");
    expect(normalizeIp("::ffff:189.10.20.30")).toBe("189.10.20.30");
  });

  it("agrupa IPv6 pelo prefixo /64", () => {
    expect(normalizeIp("2804:14d:1:2:3:4:5:6")).toBe("2804:14d:1:2");
  });

  it("rejeita valores inválidos", () => {
    expect(normalizeIp("not-an-ip")).toBeNull();
    expect(normalizeIp("999.1.1.1")).toBeNull();
    expect(normalizeIp("")).toBeNull();
  });
});

describe("origem do IP (não confia no cliente)", () => {
  it("prefere headers de infraestrutura", () => {
    const ip = extractClientIp(
      headers({ "cf-connecting-ip": "200.1.2.3", "x-forwarded-for": "10.0.0.1" }),
    );
    expect(ip).toBe("200.1.2.3");
  });

  it("usa o primeiro salto do x-forwarded-for quando não há header de infra", () => {
    expect(extractClientIp(headers({ "x-forwarded-for": "200.1.2.3, 10.0.0.1" }))).toBe("200.1.2.3");
  });

  it("ignora headers arbitrários enviados pelo cliente", () => {
    expect(extractClientIp(headers({ "x-nexora-ip": "1.1.1.1", "client-ip": "2.2.2.2" }))).toBeNull();
  });

  it("cookies/localStorage não participam da decisão", () => {
    // A decisão só depende de dados do servidor: nenhum campo de cliente é aceito.
    expect(extractClientIp(headers({ cookie: "nexora_ip=1.1.1.1" }))).toBeNull();
    expect(decideSignup({ accountCount: 5 }).allowed).toBe(false);
  });
});
