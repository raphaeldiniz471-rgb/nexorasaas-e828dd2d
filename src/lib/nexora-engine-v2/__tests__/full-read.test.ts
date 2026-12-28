import { describe, it, expect } from "vitest";
import { pickListItems, detectAppKind } from "../apps";
import { fallbackBlueprint, isApplicationPrompt } from "../app-blueprint";
import { extractBrandIdentity } from "../../brand-identity";

const FARMA = `Crie um aplicativo mobile-first completo de Delivery de Farmácia chamado "FarmaVida Express". Cores azul marinho e verde menta.
Catálogo de Medicamentos e Cuidados:
Medicamentos Isentos e Alívio Rápido:
1. Paracetamol 500mg - R$ 12,90 (20 comprimidos - Alívio de dor e febre)
2. Dipirona Monoidratada 500mg - R$ 10,50 (10 comprimidos)
3. Antialérgico Loratadina 10mg - R$ 18,90 (12 comprimidos)
Dermocosméticos e Cuidados:
4. Protetor Solar Facial FPS 50 - R$ 59,90 (50g toque seco)
5. Hidratante Labial FPS 30 - R$ 19,90 (10g manteiga de cacau)
Higiene:
6. Escova Dental Macia - R$ 9,90
Taxa de entrega: R$ 6,00
Painel exclusivo para o farmacêutico acompanhar pedidos.`;

const BARBER = `Crie um aplicativo de agendamento de barbearia chamado "Navalha de Ouro". Preto e dourado.
Catálogo de Serviços:
Cabelo:
1. Corte Degradê - R$ 45,00 (40 min)
2. Corte Social - R$ 40,00 (30 min)
Barba:
3. Barba Completa - R$ 35,00 (30 min)
4. Pigmentação - R$ 25,00
Painel do barbeiro com agenda do dia.`;

describe("leitura de ponta a ponta do prompt", () => {
  it("subtítulos não interrompem: 6 itens da farmácia com categorias", () => {
    const it = pickListItems(FARMA);
    expect(it.map((x) => x.name)).toHaveLength(6);
    expect(it[0].category).toBe("Medicamentos Isentos e Alívio Rápido");
    expect(it[5].category).toBe("Higiene");
    expect(it.some((x) => /taxa/i.test(x.name))).toBe(false);
  });
  it("blueprint de delivery recebe todos os itens", () => {
    expect(isApplicationPrompt(FARMA)).toBe(true);
    expect(fallbackBlueprint(FARMA).items).toHaveLength(6);
  });
  it("sigla de produto nunca vira nome", () => {
    expect(extractBrandIdentity(FARMA).name).toBe("FarmaVida Express");
    expect(extractBrandIdentity('App "Pele Viva" com Protetor FPS 30 - R$ 10').name).toBe("Pele Viva");
  });
  it("painel em aplicativo com preços não rebaixa para SaaS", () => {
    expect(detectAppKind(FARMA)).not.toBe("saas");
    expect(detectAppKind(BARBER)).not.toBe("saas");
    expect(pickListItems(BARBER)).toHaveLength(4);
    expect(extractBrandIdentity(BARBER).name).toBe("Navalha de Ouro");
  });
  it("SaaS explícito continua SaaS", () => {
    expect(detectAppKind("Crie um SaaS de gestão com painel. Planos: Básico R$ 49")).toBe("saas");
  });
});
