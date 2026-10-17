import { describe, it, expect } from "vitest";
import { endpointDelay } from "./endpoint";
describe("endpointDelay", () => {
  it("pergunta pontuada dispara em 120ms", () => expect(endpointDelay("Quem descobriu o Brasil?", false)).toBe(120));
  it("frase aberta espera 450ms", () => expect(endpointDelay("Eu queria saber porque", false)).toBe(450));
  it("frase final fechada dispara em 150ms", () => expect(endpointDelay("me fala o clima hoje", false)).toBe(150));
});
