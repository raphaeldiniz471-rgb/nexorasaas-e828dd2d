import { describe, expect, it } from "vitest";
import { entryGate } from "@/lib/nexora-engine-v2/prompt-tabs";
describe("tela de entrada dos apps", () => {
  const g = entryGate("X");
  it("permite explorar sem conta", () => expect(g).toContain("Explorar sem conta"));
  it("novo visitante abre em Criar conta", () => expect(g).toContain("mode(!u)"));
});
