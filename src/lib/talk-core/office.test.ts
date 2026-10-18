import { describe, expect, it } from "vitest";
import { answerOwner, buildOffice, platformStatus } from "./office";
const row = (status: string) => ({ id: Math.random().toString(), status, at: "2026-10-18T10:00:00Z", ms: 100 });
describe("escritório do proprietário", () => {
  it("especialista sem telemetria é planejado, nunca ativo", () => {
    expect(buildOffice([], []).find((a) => a.id === "canvas")!.state).toBe("planejado");
  });
  it("fonte indisponível fica indisponível, sem inventar sucesso", () => {
    const o = buildOffice([{ name: "Projetos e sites", available: false, rows: [] }], []);
    expect(o.find((a) => a.id === "forge")!.state).toBe("indisponível");
  });
  it("falha vira investigação e colaboração só com incidentes registrados", () => {
    const o = buildOffice([{ name: "Projetos e sites", available: true, rows: [row("falha")] }, { name: "Incidentes", available: true, rows: [row("desconhecido")] }], []);
    expect(o.find((a) => a.id === "forge")!.collaborators).toEqual(["sentinel"]);
    expect(platformStatus(o)).toBe("degradado");
  });
  it("sem incidentes registrados não há colaboração", () => {
    const o = buildOffice([{ name: "Projetos e sites", available: true, rows: [row("falha")] }], []);
    expect(o.find((a) => a.id === "forge")!.collaborators).toEqual([]);
  });
  it("resposta cita números reais do especialista", () => {
    const o = buildOffice([{ name: "Saúde dos módulos", available: true, rows: [row("concluído"), row("concluído")] }], []);
    expect(answerOwner("o que o Aegis está fazendo?", o)).toContain("2 registros");
  });
});
import { newAlerts, poseOf } from "./office";
import { runOfficeTest, clampParams } from "./office-tests";
describe("escritório: posturas, alertas e testes", () => {
  it("teste em execução põe o agente em pé testando", () => { expect(poseOf({ state: "vigilante" }, true)).toBe("testando"); });
  it("sem atividade o agente descansa; planejado fica ausente", () => {
    expect(poseOf({ state: "vigilante" })).toBe("descansando");
    expect(poseOf({ state: "planejado" })).toBe("ausente");
  });
  it("falha nova em Segurança é urgente (chamada)", () => {
    const a = buildOffice([{ name: "Incidentes", available: true, rows: [] }], []);
    const b = buildOffice([{ name: "Incidentes", available: true, rows: [row("falha")] }], []);
    expect(newAlerts(a, b)).toMatchObject({ urgent: true, list: [{ id: "sentinel", added: 1 }] });
    expect(newAlerts(b, b).list).toEqual([]);
  });
  it("teste de estresse respeita concorrência 32", async () => {
    const r = await runOfficeTest("estresse");
    expect(r.units).toBe(2001); expect(r.peak).toBeLessThanOrEqual(32); expect(r.passed).toBe(true);
  });
  it("anti-ataque bloqueia ciclo, tempestade e ação sem aprovação", async () => {
    const r = await runOfficeTest("anti-ataque");
    expect(r.blocked.ciclo).toBeGreaterThan(0); expect(r.blocked.orçamento).toBeGreaterThan(0); expect(r.passed).toBe(true);
  });
  it("personalizado limita a 5000 unidades", () => { expect(clampParams({ units: 99999 }).units).toBe(5000); });
});
