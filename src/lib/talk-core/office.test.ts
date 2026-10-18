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
