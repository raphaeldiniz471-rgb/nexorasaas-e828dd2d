import { describe, expect, it } from "vitest";
import { buildUniversalIR } from "../../ir/builder";
import type { UniversalIR } from "../../ir/schema";
import { injectAppAuthMeta } from "../../../app-auth";
import { runUniversalCreation, type UniversalContract } from "../../universal-engine";
import { compileUniversalBooking } from "./booking-compiler";

const BOOKING = [
  "Crie um aplicativo para barbearia chamado Barbearia Horizonte com agendamento de serviços.",
  "Corte clássico: R$ 45,00 (30 min)",
  "Barba: R$ 35,00 (20 min)",
  "Equipe: Ana (Barbeira), Carlos (Barbeiro)",
  "Horário de funcionamento: das 9h às 19h",
  "Fechado aos domingos. Segunda: fechado.",
  "WhatsApp: (21) 99999-8888",
].join("\n");

const contractFor = (ir: UniversalIR): UniversalContract => ({
  lane: ir.meta.intentLane,
  kind: ir.meta.primaryKind,
  families: [...new Set(ir.modules.map((module) => module.block))],
  capabilities: ir.capabilities.resolved,
  serverEnforced: ir.capabilities.serverEnforced,
  unmet: ir.capabilities.unmetConditions.map((item) => `${item.capability}: ${item.reason}`),
});

const bookingIR = () => buildUniversalIR({ prompt: BOOKING });

describe("Universal Booking Compiler — 3.6.3.4", () => {
  it("roteia Booking pelo Universal, preserva o hero e mantém os estágios do compilador", () => {
    const hero = "https://images.example.com/barbearia-universal-hero.jpg";
    const result = runUniversalCreation({ prompt: BOOKING, visuals: { hero } });
    expect(result.ok).toBe(true);
    expect(result.stages).toEqual(["universal:ir", "universal:application", "universal:booking", "gate"]);
    expect(result.stages).toContain("universal:booking"); // não pode cair na autocorreção de loja
    if (!result.ok) return;
    expect(result.html).toContain('<body data-app="booking">');
    expect(result.html).toContain('id="bk-data"');
    const raw = result.html.match(/<script type="application\/json" id="bk-data">([\s\S]*?)<\/script>/)?.[1];
    expect(raw).toBeTruthy();
    const data = JSON.parse(raw!);
    expect(data.hero).toBe(hero);
  });

  it("preserva serviços, preços incluindo null, duração, equipe, horários, dias fechados, WhatsApp e hero", () => {
    const prompt = BOOKING;
    const ir = bookingIR();
    expect(ir.application?.lane).toBe("booking");
    if (ir.application?.lane !== "booking") return;
    const withNullPrice = {
      ...ir,
      application: {
        ...ir.application,
        booking: {
          ...ir.application.booking,
          services: ir.application.booking.services.map((service, index) =>
            index === 1 ? { ...service, priceCents: null, priceBrl: null } : service,
          ),
        },
      },
    } as UniversalIR;
    const hero = "https://images.example.com/barbearia-hero.jpg";
    const result = compileUniversalBooking(withNullPrice, { prompt, visuals: { hero } }, contractFor(ir));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const raw = result.html.match(/<script type="application\/json" id="bk-data">([\s\S]*?)<\/script>/)?.[1];
    const data = JSON.parse(raw!);
    expect(data.services).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "Corte clássico", price: 45, minutes: 30 }),
      expect.objectContaining({ name: "Barba", price: null, minutes: 20 }),
    ]));
    expect(data.staff).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "Ana", role: "Barbeira" }),
      expect.objectContaining({ name: "Carlos", role: "Barbeiro" }),
    ]));
    expect(data.open).toBe(9);
    expect(data.close).toBe(19);
    expect(data.closed).toEqual(expect.arrayContaining([0, 1]));
    expect(data.wa).toBe("https://wa.me/5521999998888");
    expect(data.source).toBe("nativo");
    expect(data.hero).toBe(hero);
  });

  it.each([
    ["21999998888", "https://wa.me/5521999998888"],
    ["(21) 99999-8888", "https://wa.me/5521999998888"],
    ["21 99999 8888", "https://wa.me/5521999998888"],
    ["(21) 9 9999-8888", "https://wa.me/5521999998888"],
    ["+55 (21) 99999-8888", "https://wa.me/5521999998888"],
    ["55 21 99999-8888", "https://wa.me/5521999998888"],
    ["21 3333-4444", "https://wa.me/552133334444"],
    ["(21) 3333-4444", "https://wa.me/552133334444"],
  ])("normaliza WhatsApp %s sem perder dígitos nem duplicar o código do país", (phone, expected) => {
    const prompt = BOOKING.replace("WhatsApp: (21) 99999-8888", "WhatsApp: " + phone);
    const result = runUniversalCreation({ prompt });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const raw = result.html.match(/<script type="application\/json" id="bk-data">([\s\S]*?)<\/script>/)?.[1];
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw!).wa).toBe(expected);
  });
  it("preserva data-app=booking e recebe nx-app por injeção posterior do host", () => {
    const result = runUniversalCreation({ prompt: BOOKING });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.html).not.toContain('meta name="nx-app"');
    const hosted = injectAppAuthMeta(result.html, "123e4567-e89b-12d3-a456-426614174000", "https://api.example.com");
    expect(hosted).toContain('<body data-app="booking">');
    expect(hosted).toContain('name="nx-app"');
    expect(hosted).toContain('content="123e4567-e89b-12d3-a456-426614174000"');
    expect(hosted).toContain('data-api="https://api.example.com"');
  });

  it("falha fechada sem serviços, sem chamar o compilador legado", () => {
    const ir = bookingIR();
    if (ir.application?.lane !== "booking") throw new Error("Fixture não gerou Booking.");
    const empty = {
      ...ir,
      application: { ...ir.application, booking: { ...ir.application.booking, services: [] } },
    } as UniversalIR;
    const result = compileUniversalBooking(empty, { prompt: BOOKING }, contractFor(ir));
    expect(result).toMatchObject({ ok: false, reason: "NEEDS_SERVICES", stages: ["universal:ir"] });
    const routed = runUniversalCreation({ prompt: "Crie um aplicativo para barbearia com agendamento." });
    expect(routed.ok).toBe(false);
    if (!routed.ok) {
      expect(routed.reason).toBe("NEEDS_SERVICES");
    }
    expect(routed.stages).toEqual(["universal:ir"]);
  });

  it("falha fechada para duração fora de 10–480 minutos e horário inválido", () => {
    const ir = bookingIR();
    if (ir.application?.lane !== "booking") throw new Error("Fixture não gerou Booking.");
    const badDuration = {
      ...ir,
      application: {
        ...ir.application,
        booking: {
          ...ir.application.booking,
          services: ir.application.booking.services.map((service, index) =>
            index === 0 ? { ...service, minutes: 481 } : service,
          ),
        },
      },
    } as UniversalIR;
    const badHours = {
      ...ir,
      application: {
        ...ir.application,
        booking: { ...ir.application.booking, hours: { open: 19, close: 9 } },
      },
    } as UniversalIR;
    for (const invalid of [badDuration, badHours]) {
      expect(compileUniversalBooking(invalid, { prompt: BOOKING }, contractFor(ir))).toMatchObject({
        ok: false, reason: "INVALID_BOOKING_CONTRACT", stages: ["universal:ir"],
      });
    }
  });

  it("rejeita lane incompatível sem fallback", () => {
    const ir = bookingIR();
    const invalid = { ...ir, application: undefined } as unknown as UniversalIR;
    expect(compileUniversalBooking(invalid, { prompt: BOOKING }, contractFor(ir))).toMatchObject({
      ok: false, reason: "INVALID_BOOKING_CONTRACT", stages: ["universal:ir"],
    });
  });

  it("mantém Delivery, Commerce, SaaS, Website e Routine nos compiladores atuais", () => {
    const delivery = runUniversalCreation({ prompt: "Crie um aplicativo de delivery chamado Horizonte com pedidos e rastreamento.\nHambúrguer: R$ 25,00" });
    expect(delivery.ok).toBe(true);
    expect(delivery.stages).toContain("universal:delivery");
    const store = runUniversalCreation({ prompt: "Crie uma loja virtual chamada Loja Horizonte com carrinho e Pix. Camisa: R$ 80,00" });
    expect(store.ok).toBe(true);
    expect(store.stages).toContain("universal:commerce");
    const saas = runUniversalCreation({ prompt: "Crie um SaaS chamado PetNexus com Tutores (nome, telefone) e Pets (nome, especie, tutor)" });
    expect(saas.ok).toBe(true);
    expect(saas.stages).toContain("universal:modular");
    const website = runUniversalCreation({ prompt: "Crie um site institucional para a Clínica Horizonte. Sobre: Atendimento desde 2010." });
    expect(website.ok).toBe(true);
    expect(website.stages).toContain("universal:website");
    const routine = runUniversalCreation({ prompt: "Crie um aplicativo de hábitos com checklist diário: Beber água, Treinar e Ler." });
    expect(routine.ok).toBe(true);
    expect(routine.stages).not.toContain("universal:booking");
  });
});
