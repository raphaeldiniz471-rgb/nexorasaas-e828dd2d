import { describe, it, expect } from "vitest";
import { endpointDelay } from "./endpoint";
describe("endpointDelay", () => {
  it("pergunta pontuada dispara em 1200ms", () => expect(endpointDelay("Quem descobriu o Brasil?", false)).toBe(1200));
  it("frase aberta espera 2000ms", () => expect(endpointDelay("Eu queria saber porque", false)).toBe(2000));
  it("frase final fechada dispara em 1300ms", () => expect(endpointDelay("me fala o clima hoje", false)).toBe(1300));
});
