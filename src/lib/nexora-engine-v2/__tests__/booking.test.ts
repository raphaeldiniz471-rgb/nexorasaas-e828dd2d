import { describe, it, expect } from "vitest";
import { isBookingPrompt, nativeBookingSpec, normalizeBookingSpec, freeSlots, renderBookingApp } from "../booking";
import { isModularAppPrompt } from "../app-modular";

const SPEC_PROMPT = `CRIE UM APLICATIVO PROFISSIONAL PARA BARBEARIA com qualidade visual de um produto SaaS premium, predominantemente preto.
SISTEMA DE AGENDAMENTO INTELIGENTE
- Catálogo de serviços com:
  - Nome
  - Descrição
  - Preço
  - Duração estimada
  - Botão para agendar
- Perfil dos barbeiros com:
  - Foto
  - Especialidade
PAINEL ADMINISTRATIVO com agenda do dia.`;

const REAL = `Crie um aplicativo de agendamento de barbearia chamado "Navalha de Ouro". Preto e dourado. Aberto das 9h às 18h.
Serviços:
1. Corte Degradê - R$ 45,00 (40 min)
2. Barba Completa - R$ 35,00 (30 min)
Barbeiros: Rafael, Diego`;

describe("molde de agendamento", () => {
  it("barbearia com agendamento vai para o molde de agenda, não para rotina", () => {
    expect(isBookingPrompt(SPEC_PROMPT)).toBe(true);
    expect(isBookingPrompt(REAL)).toBe(true);
    expect(isModularAppPrompt(REAL)).toBe(false);
    expect(isBookingPrompt("Crie um SaaS de gestão para barbearias com agendamento")).toBe(false);
  });
  it("tópicos de especificação nunca viram serviço", () => {
    expect(nativeBookingSpec(SPEC_PROMPT).services).toHaveLength(0);
  });
  it("lê serviços, duração, profissionais e horário reais", () => {
    const s = nativeBookingSpec(REAL);
    expect(s.brand).toBe("Navalha de Ouro");
    expect(s.services.map((x) => [x.name, x.price, x.minutes])).toEqual([["Corte Degradê", 45, 40], ["Barba Completa", 35, 30]]);
    expect(s.staff.map((x) => x.name)).toEqual(["Rafael", "Diego"]);
    expect([s.open, s.close]).toEqual([9, 18]);
  });
  it("IA não consegue inventar serviço, preço ou instrução", () => {
    const s = normalizeBookingSpec({ appName: "Navalha de Ouro", tagline: null, services: [{ name: "Corte Degradê", price: 45, minutes: 40, category: null }, { name: "Barba Completa", price: 99, minutes: 30, category: null }, { name: "Botão para agendar", price: null, minutes: null, category: null }, { name: "Hidratação VIP", price: 80, minutes: 60, category: null }], staff: [{ name: "Rafael", role: null }], openHour: 9, closeHour: 18 }, REAL);
    expect(s.services.map((x) => x.name)).toEqual(["Corte Degradê", "Barba Completa"]);
    expect(s.services[1].price).toBe(null);
  });
  it("horário ocupado e domingo fechado não aparecem", () => {
    const day = new Date(2030, 0, 7); // segunda
    const taken = [{ start: new Date(2030, 0, 7, 10, 0).getTime(), minutes: 40 }];
    const sl = freeSlots({ open: 9, close: 12, closed: [0] }, day, 40, taken, 0);
    expect(sl).toEqual(["09:00", "11:00"]);
    expect(freeSlots({ open: 9, close: 12, closed: [0] }, new Date(2030, 0, 6), 30, [], 0)).toEqual([]);
  });
  it("app gerado não tem planos nem botão Assinar", () => {
    const h = renderBookingApp(nativeBookingSpec(REAL), { prompt: REAL });
    expect(h).toContain("Corte Degradê");
    expect(h).not.toMatch(/Assinar|Planos/);
  });
});

describe("trava de negação", () => {
  it("'não incluir agendamento' nunca vira molde de agenda", () => {
    expect(isBookingPrompt(`Crie um aplicativo institucional para academia. Estúdio de Boxe & Muay Thai.\n- Não incluir fluxo de agendamento de horário nem calendário.`)).toBe(false);
    expect(isBookingPrompt(`App para barbearia sem agendamento, só vitrine.`)).toBe(false);
  });
});
