import { describe, expect, it } from "vitest";
import { resolveNav } from "./nav";
import { splitCommands } from "./multi-intent";

describe("navegação por comando do Nexora Talk", () => {
  it("leva ao ambiente de testes", () => {
    expect(resolveNav("Vai para o ambiente de testes")?.to).toBe("/jarvis/testes");
    expect(resolveNav("me leva pro laboratório")?.to).toBe("/jarvis/testes");
  });
  it("abre áreas reais da Nexora", () => {
    expect(resolveNav("abre o financeiro")?.to).toBe("/financas");
    expect(resolveNav("vai para o CRM")?.to).toBe("/crm");
    expect(resolveNav("volta para a sala de comando")?.to).toBe("/jarvis");
  });
  it("pergunta ou pedido de criação não troca de tela", () => {
    expect(resolveNav("como vai o financeiro?")).toBeNull();
    expect(resolveNav("cria um documento sobre finanças e abre")).toBeNull();
    expect(resolveNav("abre o projeto")).toBeNull();
    expect(resolveNav("toca uma música")).toBeNull();
  });
  it("pedido com navegação e outra ação vira duas tarefas, nos dois sentidos", () => {
    expect(splitCommands("vai para o ambiente de testes e toca uma música")).toEqual(["vai para o ambiente de testes", "toca uma música"]);
    expect(splitCommands("toca uma música e vai para o financeiro")).toEqual(["toca uma música", "vai para o financeiro"]);
  });
});
