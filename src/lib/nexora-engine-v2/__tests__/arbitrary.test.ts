import { parseRequirements } from "/dev-server/src/lib/nexora-engine-v2/structure";
import { test, expect } from "vitest";
test("arb", () => { const r = parseRequirements("App com cadastro de veículos (placa, modelo, valor) e controle de treinos"); expect(r.entities.map(e=>e.slug)).toEqual(["veiculos","treinos"]); expect(r.entities[0].fields[2].type).toBe("money"); });
