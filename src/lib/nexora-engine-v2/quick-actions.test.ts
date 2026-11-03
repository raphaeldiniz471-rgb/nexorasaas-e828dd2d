import { expect, test } from "vitest";
import { pickAddress } from "@/lib/nexora-engine-v2/prompt-tabs";
test("endereço do prompt vai para o Rota", () => {
  expect(pickAddress("Endereço: Rua Augusta, 1500 - São Paulo/SP\nWhats (11) 91234-5678")).toBe("Rua Augusta, 1500 - São Paulo/SP");
});
