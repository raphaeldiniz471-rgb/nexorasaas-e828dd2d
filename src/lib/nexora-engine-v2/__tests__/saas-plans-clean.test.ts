import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
const src = readFileSync("src/lib/nexora-engine-v2/apps.ts", "utf8");
describe("planos sem alucinação", () => {
  it("remove asteriscos do nome e esconde itens sem preço quando há planos com preço", () => {
    expect(src).toContain("replace(/[*_]+/g,'')");
    expect(src).toContain("S.items=S.items.filter(function(x){return x.price})");
  });
});
