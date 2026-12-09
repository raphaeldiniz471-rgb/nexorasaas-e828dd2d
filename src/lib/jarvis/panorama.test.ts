import { describe, expect, it } from "vitest";
import { brtMidnight, dailyEmailWindow, isPanoramaAsk, panoramaEmail, panoramaWindow, speakPanorama, usageBreakdown, type Panorama } from "./panorama";
import { resolveNav } from "./nav";

const base: Panorama = { since: "", until: "", visitors: 12, newVisitors: 5, signups: 2, activeUsers: 3, assistantTurns: 7, projects: 1, published: 0, aiCalls: 20, aiFailures: 0, creditsUsed: 5, creditUsers: 1, usage: [{ label: "perguntas ao Assistente", count: 7 }], partial: false };

describe("panorama do dono", () => {
  it("o e-mail das 9h cobre da meia-noite às 9h de Brasília e só sai a partir das 9h", () => {
    // 12:05 UTC = 09:05 em Brasília
    const w = dailyEmailWindow(new Date("2026-12-09T12:05:00Z"));
    expect(w?.since).toBe("2026-12-09T03:00:00.000Z");
    expect(w?.until).toBe("2026-12-09T12:00:00.000Z");
    expect(dailyEmailWindow(new Date("2026-12-09T11:05:00Z"))).toBeNull(); // 08:05
    expect(dailyEmailWindow(new Date("2026-12-09T15:05:00Z"))).toBeNull(); // 12:05
  });
  it("a virada do dia segue Brasília, não UTC", () => {
    // 01:30 UTC do dia 9 ainda é dia 8 em Brasília
    expect(brtMidnight(new Date("2026-12-09T01:30:00Z")).toISOString()).toBe("2026-12-08T03:00:00.000Z");
    const y = panoramaWindow("panorama de ontem", new Date("2026-12-09T14:00:00Z"));
    expect([y.since, y.until]).toEqual(["2026-12-08T03:00:00.000Z", "2026-12-09T03:00:00.000Z"]);
  });
  it("reconhece o pedido de panorama e ignora o resto", () => {
    for (const t of ["me dá o panorama geral", "como está a Nexora hoje?", "quantos usuários entraram na página de apresentação hoje", "resumo geral da plataforma"]) expect(isPanoramaAsk(t)).toBe(true);
    for (const t of ["abre o financeiro", "toca uma música", "quanto faturei este mês?", "quantos clientes tenho no CRM"]) expect(isPanoramaAsk(t)).toBe(false);
  });
  it("fala só os números lidos e não inventa movimento", () => {
    const s = speakPanorama(base, "hoje");
    expect(s).toContain("12 pessoas passaram");
    expect(s).toContain("2 contas novas");
    expect(s).toContain("5 créditos por 1 usuário");
    expect(speakPanorama({ ...base, visitors: 0, signups: 0, activeUsers: 0, creditsUsed: 0, projects: 0 }, "hoje")).toContain("sem movimento");
  });
  it("agrupa o uso real e monta o e-mail com os mesmos números", () => {
    expect(usageBreakdown(["pesquisa_web", "conhecimento_geral", "pesquisa_web"])[0]).toEqual({ label: "pesquisas na internet", count: 2 });
    const m = panoramaEmail(base, "2026-12-09");
    expect(m.subject).toContain("09/12/2026");
    expect(m.content).toContain("Créditos gastos");
    expect(m.content).toContain("5 por 1 usuário");
  });
  it("áreas do dono só abrem por comando para o dono", () => {
    expect(resolveNav("abre o painel do dono")?.to).not.toBe("/owner");
    expect(resolveNav("abre o painel do dono", true)?.to).toBe("/owner");
    expect(resolveNav("vai para a saúde da Nexora")).toBeNull();
    expect(resolveNav("vai para os créditos")?.to).toBe("/creditos");
  });
});
