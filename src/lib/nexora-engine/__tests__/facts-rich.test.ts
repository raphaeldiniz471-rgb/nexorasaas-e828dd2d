import { describe, expect, it } from "vitest";
import { buildBriefing, buildContentContract, buildStrategy, buildCopyBrief, buildArchitecture, generateDesignSystem, planAssets } from "../index";
import { parseExplicitCtas, parseMenuCategories, parseNavigation, parsePeople, parseReservations } from "../facts-rich";

const CASA = `Crie um site para CASA AROMA.
HEADER
CASA AROMA
Menu:
- Início
- Nossa História
- Cardápio
- Contato
CTA:
RESERVAR MESA
CARDÁPIO
ENTRADAS
Croqueta de Costela
Costela bovina desfiada, ervas frescas e molho de pimenta defumada.
R$ 32
Burrata da Casa
Burrata cremosa, tomates assados e pesto.
R$ 38
PRINCIPAIS
Filé da Casa
Filé grelhado, purê de mandioquinha e legumes tostados.
R$ 79
CHEF
À frente da nossa cozinha
Chef Gabriel Andrade
“Minha cozinha respeita a origem de cada ingrediente.”
RESERVAS
Sua mesa está esperando por você.
Botão:
RESERVAR PELO WHATSAPP
Abrir o WhatsApp com a mensagem:
“Olá! Gostaria de reservar uma mesa na Casa Aroma.”
Almoço
12:00 — 15:00
Jantar
19:00 — 23:00`;

describe("extrator rico universal", () => {
  it("preserva categorias, itens, descrições e preços", () => {
    const categories = parseMenuCategories(CASA);
    expect(categories.map((item) => item.name)).toEqual(["ENTRADAS", "PRINCIPAIS"]);
    expect(categories.flatMap((item) => item.items)).toHaveLength(3);
    expect(categories[0]?.items[0]).toMatchObject({ name: "Croqueta de Costela", price: "R$ 32", category: "ENTRADAS" });
  });

  it("preserva pessoa, citação, reservas, navegação e mensagem literal", () => {
    expect(parsePeople(CASA)[0]).toMatchObject({ name: "Gabriel Andrade", role: "Chef" });
    expect(parsePeople(CASA)[0]?.quote).toContain("origem de cada ingrediente");
    expect(parseReservations(CASA)).toHaveLength(2);
    expect(parseNavigation(CASA).map((item) => item.label)).toEqual(["Início", "Nossa História", "Cardápio", "Contato"]);
    expect(parseExplicitCtas(CASA).some((item) => item.message === "Olá! Gostaria de reservar uma mesa na Casa Aroma.")).toBe(true);
  });

  it("leva dados ricos até o contrato final", () => {
    const briefing = buildBriefing(CASA);
    const strategy = buildStrategy(briefing);
    const copy = buildCopyBrief(briefing, strategy, "casa");
    const architecture = buildArchitecture(briefing, strategy, copy, "casa");
    const design = generateDesignSystem(briefing, strategy, "casa");
    const assets = planAssets({ architecture, design, userImages: [], searchImages: [], seed: "casa" });
    const contract = buildContentContract({ briefing, strategy, copy, architecture, design, assets });
    expect(contract.businessFacts.menuCategories?.flatMap((item) => item.items)).toHaveLength(3);
    expect(contract.businessFacts.people?.[0]?.name).toBe("Gabriel Andrade");
    expect(contract.businessFacts.reservations).toHaveLength(2);
  });
});