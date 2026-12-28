import { describe, it, expect } from "vitest";
import { splitCommands, closingLine, isRestCommand } from "./multi-intent";
describe("multi-intent", () => {
  it("divide comandos encadeados na ordem", () => {
    expect(splitCommands("toca a música Evidências, cria um PDF sobre nutrição e depois manda um WhatsApp para o Lucas")).toEqual(["toca a música Evidências", "cria um PDF sobre nutrição", "manda um WhatsApp para o Lucas"]);
  });
  it("não divide frase única", () => {
    expect(splitCommands("quem ganhou a copa de 2022")).toEqual(["quem ganhou a copa de 2022"]);
  });
  it("fecha com nome", () => {
    expect(closingLine("Raphael", "Pronto.")).toBe("Posso te ajudar com mais alguma coisa, Raphael?");
    expect(closingLine("Raphael", "Quer a primeira ou a segunda?")).toBe("");
  });
  it("entende pedido de descanso", () => { expect(isRestCommand("pode descansar")).toBe(true); expect(isRestCommand("cria um app")).toBe(false); });
});
