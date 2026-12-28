import { describe, it, expect } from "vitest";
import {
  computeBillingState,
  entitlementsFor,
  hasEntitlement,
  trialUrgency,
  canStartTrial,
  PRO_ENTITLEMENTS,
  TRIAL_DURATION_MS,
  DAY_MS,
  type BillingProfileRow,
} from "../billing-trial";

const NOW = Date.parse("2026-03-10T12:00:00.000Z");

function newTrialRow(startMs = NOW): BillingProfileRow {
  return {
    plan: "pro",
    plan_source: "trial",
    trial_started_at: new Date(startMs).toISOString(),
    trial_ends_at: new Date(startMs + TRIAL_DURATION_MS).toISOString(),
    trial_status: "active",
    trial_used: true,
    subscription_status: "none",
  };
}

describe("Trial Pro de 14 dias", () => {
  it("1. novo usuário recebe trial ativo com plano Pro", () => {
    const s = computeBillingState(newTrialRow(), NOW);
    expect(s.isTrial).toBe(true);
    expect(s.plan).toBe("pro");
    expect(s.planSource).toBe("trial");
  });

  it("2. trial dura exatamente 14 dias", () => {
    const row = newTrialRow();
    expect(Date.parse(row.trial_ends_at!) - Date.parse(row.trial_started_at!)).toBe(14 * DAY_MS);
    expect(computeBillingState(row, NOW).daysLeft).toBe(14);
    expect(computeBillingState(row, NOW + 13 * DAY_MS).daysLeft).toBe(1);
  });

  it("3. trial ativo libera TODOS os entitlements Pro", () => {
    const s = computeBillingState(newTrialRow(), NOW);
    expect(entitlementsFor(s)).toEqual([...PRO_ENTITLEMENTS]);
    for (const e of PRO_ENTITLEMENTS) expect(hasEntitlement(s, e)).toBe(true);
  });

  it("4/5/6. dados forjados pelo cliente não liberam Pro (fonte da verdade é o backend)", () => {
    // localStorage / request / estado React forjados = campos mentirosos na linha
    const forged: BillingProfileRow = {
      plan: "pro",
      plan_source: "paid",
      trial_status: "active",
      trial_ends_at: new Date(NOW + 999 * DAY_MS).toISOString(),
      trial_used: false,
      subscription_status: "none",
    };
    // O servidor recalcula pelo estado real: sem assinatura ativa e com trial
    // já expirado no banco, o resultado é Free.
    const real: BillingProfileRow = { ...forged, trial_status: "expired", trial_ends_at: new Date(NOW - DAY_MS).toISOString() };
    const s = computeBillingState(real, NOW);
    expect(s.isPro).toBe(false);
    expect(s.plan).toBe("free");
    expect(entitlementsFor(s)).toEqual([]);
  });

  it("7/8. trial expirado perde Pro e volta para Free", () => {
    const s = computeBillingState(newTrialRow(), NOW + TRIAL_DURATION_MS + 1);
    expect(s.isPro).toBe(false);
    expect(s.plan).toBe("free");
    expect(s.trialStatus).toBe("expired");
    expect(s.trialExpired).toBe(true);
  });

  it("9. usuário não obtém segundo trial", () => {
    expect(canStartTrial({ trial_used: false, subscription_status: "none" })).toBe(true);
    expect(canStartTrial({ trial_used: true })).toBe(false);
    expect(canStartTrial({ trial_used: false, trial_started_at: new Date(NOW).toISOString() })).toBe(false);
    // logout/login não reseta: trial_used permanece true após expirar
    const expired = computeBillingState(newTrialRow(), NOW + 30 * DAY_MS);
    expect(expired.trialUsed).toBe(true);
    expect(canStartTrial({ trial_used: expired.trialUsed })).toBe(false);
  });

  it("10. assinatura durante o trial converte para PRO_PAID sem downgrade", () => {
    const row: BillingProfileRow = { ...newTrialRow(), subscription_status: "active" };
    const s = computeBillingState(row, NOW + 3 * DAY_MS);
    expect(s.isPaid).toBe(true);
    expect(s.isTrial).toBe(false);
    expect(s.plan).toBe("pro");
    expect(s.planSource).toBe("paid");
    expect(s.trialStatus).toBe("converted");
  });

  it("11. Pro pago não sofre downgrade após o fim do período do trial", () => {
    const row: BillingProfileRow = { ...newTrialRow(), subscription_status: "active" };
    const s = computeBillingState(row, NOW + 90 * DAY_MS);
    expect(s.isPro).toBe(true);
    expect(s.plan).toBe("pro");
  });

  it("11b. assinatura cancelada/inadimplente não mantém Pro", () => {
    for (const status of ["canceled", "past_due"] as const) {
      const row: BillingProfileRow = { ...newTrialRow(), trial_status: "converted", subscription_status: status };
      expect(computeBillingState(row, NOW + 40 * DAY_MS).isPro).toBe(false);
    }
  });

  it("12. datas e timezones são tratados corretamente (UTC absoluto)", () => {
    const startLocal = "2026-03-10T09:00:00-03:00"; // 12:00Z
    const row: BillingProfileRow = {
      trial_started_at: startLocal,
      trial_ends_at: new Date(Date.parse(startLocal) + TRIAL_DURATION_MS).toISOString(),
      trial_status: "active",
      trial_used: true,
      subscription_status: "none",
    };
    expect(computeBillingState(row, NOW).isTrial).toBe(true);
    // relógio do dispositivo adiantado não importa: usamos o tempo do servidor
    expect(computeBillingState(row, Date.parse(startLocal) + TRIAL_DURATION_MS - 1).isTrial).toBe(true);
    expect(computeBillingState(row, Date.parse(startLocal) + TRIAL_DURATION_MS).isTrial).toBe(false);
  });

  it("13. expiração vale mesmo sem o usuário abrir o sistema no momento exato", () => {
    // Linha ainda marcada como 'active' no banco (cron não rodou):
    const stale = newTrialRow();
    const s = computeBillingState(stale, NOW + 60 * DAY_MS);
    expect(s.isPro).toBe(false);
    expect(s.trialStatus).toBe("expired");
  });

  it("14/15. owner ilimitado e ausência de perfil resolvem com segurança", () => {
    expect(computeBillingState(null, NOW).isPro).toBe(false);
    expect(computeBillingState(null, NOW, { unlimited: true }).isPro).toBe(true);
    expect(computeBillingState(null, NOW, { unlimited: true }).planSource).toBe("owner");
  });

  it("avisos progressivos da UI", () => {
    const row = newTrialRow();
    expect(trialUrgency(computeBillingState(row, NOW))).toBe("info");
    expect(trialUrgency(computeBillingState(row, NOW + 11 * DAY_MS))).toBe("warning"); // 3 dias
    expect(trialUrgency(computeBillingState(row, NOW + 13.5 * DAY_MS))).toBe("critical");
    expect(trialUrgency(computeBillingState(row, NOW + 15 * DAY_MS))).toBe("expired");
  });
});
