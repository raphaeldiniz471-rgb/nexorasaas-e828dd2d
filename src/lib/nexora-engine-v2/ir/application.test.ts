import { describe, expect, it } from "vitest";
import { buildUniversalIR } from "./builder";
import { validateIR } from "./schema";

describe("ApplicationContract no UniversalIR", () => {
  it("mantém Delivery e CommerceContract coexistindo", () => {
    const ir = buildUniversalIR({ prompt: [
      "Crie um aplicativo de delivery para pizzaria com motoboy.", "Produtos:",
      "- Pizza Margherita - R$ 45,00", "- Refrigerante - R$ 8,00",
      "Adicionais: Queijo extra (+ R$ 5,00).", "Taxa de entrega R$ 6,00; grátis acima de R$ 80,00.",
      "Rastreio: Confirmado → Preparando → Saiu para entrega → Entregue.", "Painel administrativo.",
    ].join("\n") });
    expect(ir.application?.lane).toBe("delivery");
    if (ir.application?.lane !== "delivery") throw new Error("lane delivery esperada");
    expect(ir.meta.primaryKind).toBe("commerce");
    expect(ir.commerce).toBeDefined();
    expect(ir.application.delivery.courierMarker).toBe("🛵");
    expect(ir.application.delivery.items.map(x => x.priceCents)).toEqual([4500, 800, 500]);
    expect(ir.application.delivery.deliveryFeeCents).toBe(600);
    expect(ir.application.delivery.freeDeliveryOverCents).toBe(8000);
    expect(ir.application.delivery.addons[0]?.priceCents).toBe(500);
    expect(ir.application.delivery.trackingSteps.length).toBeGreaterThanOrEqual(3);
    expect(validateIR(ir).ok).toBe(true);
  });

  it("projeta Booking com serviços, minutos, equipe e horários", () => {
    const ir = buildUniversalIR({ prompt: [
      "Crie um aplicativo de agendamento para barbearia.", "Serviços:",
      "- Corte - R$ 40,00 (30 min)", "- Barba - R$ 25,00 (20 min)",
      "Profissionais: João, Pedro.", "Horário das 09h às 18h. Fechado aos domingos.",
      "WhatsApp: (21) 99999-8888.",
    ].join("\n") });
    expect(ir.application?.lane).toBe("booking");
    if (ir.application?.lane !== "booking") throw new Error("lane booking esperada");
    expect(ir.application.booking.services.map(x => x.minutes)).toEqual([30, 20]);
    expect(ir.application.booking.services[0]?.priceCents).toBe(4000);
    expect(ir.application.booking.hours).toEqual({ open: 9, close: 18 });
    expect(ir.application.booking.closedDays).toContain(0);
    expect(ir.application.booking.staff.length).toBeGreaterThan(0);
  });

  it("projeta Modular com widgets, timer e onboarding", () => {
    const ir = buildUniversalIR({ prompt: "Crie um aplicativo de rotina semanal de estudos com Pomodoro de 25 minutos. Funções: Hidratação, Diário, Metas e Tarefas." });
    expect(ir.application?.lane).toBe("modular");
    if (ir.application?.lane !== "modular") throw new Error("lane modular esperada");
    expect(ir.application.routine.timerSeconds).toBe(1500);
    expect(ir.application.routine.features.map(x => x.widgetKind)).toEqual(expect.arrayContaining(["water", "journal", "goal", "task"]));
    expect(ir.application.routine.onboarding?.flow?.steps.length).toBeGreaterThan(0);
  });

  it("preserva tipos money e samples em Chameleon", () => {
    const finance = buildUniversalIR({ prompt: "Crie um aplicativo pessoal para controle de gastos e despesas." });
    expect(finance.application?.lane).toBe("chameleon");
    if (finance.application?.lane !== "chameleon") throw new Error("lane chameleon esperada");
    expect(finance.application.collection.fields.some(x => x.type === "money")).toBe(true);
    const notes = buildUniversalIR({ prompt: "Crie um aplicativo pessoal de notas." });
    if (notes.application?.lane !== "chameleon") throw new Error("lane chameleon esperada");
    expect(notes.application.collection.samples.length).toBeGreaterThan(0);
  });

  it("preserva abas e coleção em Chameleon-Tabs", () => {
    const ir = buildUniversalIR({ prompt: "Crie um aplicativo pessoal de tarefas com abas: Tarefas, Categorias e Perfil." });
    expect(ir.application?.lane).toBe("chameleon-tabs");
    if (ir.application?.lane !== "chameleon-tabs") throw new Error("lane chameleon-tabs esperada");
    expect(ir.application.declaredTabs.map(x => x.title)).toEqual(["Tarefas", "Categorias", "Perfil"]);
    expect(ir.application.collection.fields.length).toBeGreaterThan(0);
  });

  it("projeta Tabs declaradas com SVG e sem contato inventado", () => {
    const ir = buildUniversalIR({ prompt: "Crie um aplicativo para barbearia com abas: Serviços, Agendar e Perfil. Serviços: Corte - R$ 40,00." });
    expect(ir.application?.lane).toBe("tabs");
    if (ir.application?.lane !== "tabs") throw new Error("lane tabs esperada");
    expect(ir.application.tabs.declaredTabs).toHaveLength(3);
    expect(ir.application.tabs.declaredTabs.every(x => x.icon.includes("<svg"))).toBe(true);
    expect(ir.application.tabs.whatsapp).toBeNull();
  });

  it("preserva faixas e links em Media", () => {
    const ir = buildUniversalIR({ prompt: [
      "Crie um aplicativo de streaming de músicas.",
      "- Música Exemplo - Artista Exemplo - gênero: Rock https://cdn.example.com/musica.mp3",
    ].join("\n") });
    expect(ir.application?.lane).toBe("media");
    if (ir.application?.lane !== "media") throw new Error("lane media esperada");
    expect(ir.application.media.tracks[0]?.name).toBe("Música Exemplo");
    expect(ir.application.media.tracks[0]?.src).toContain("musica.mp3");
    expect(ir.application.media.tracks[0]?.type).toBe("audio");
  });

  it("representa Screens sem depender de abas declaradas", () => {
    const ir = buildUniversalIR({ prompt: "Crie um aplicativo mobile para acompanhamento de frota com painel de veículos e status de manutenção." });
    expect(ir.application?.lane).toBe("screens");
    if (ir.application?.lane !== "screens") throw new Error("lane screens esperada");
    expect(ir.application.screens).toHaveLength(1);
    expect(ir.application.screens[0]?.lines.join(" ")).toContain("frota");
  });

  it("rejeita primaryKind e intentLane incompatíveis", () => {
    const ir = buildUniversalIR({ prompt: "Crie um aplicativo pessoal para controle de gastos." });
    const wrongKind = structuredClone(ir);
    wrongKind.meta.primaryKind = "commerce";
    const kindResult = validateIR(wrongKind);
    expect(kindResult.ok).toBe(false);
    if (!kindResult.ok) expect(kindResult.issues.join(" ")).toContain("primaryKind");
    const wrongLane = structuredClone(ir);
    wrongLane.meta.intentLane = "tabs";
    const laneResult = validateIR(wrongLane);
    expect(laneResult.ok).toBe(false);
    if (!laneResult.ok) expect(laneResult.issues.join(" ")).toContain("intentLane");
  });

  it("rejeita campos obrigatórios ausentes na união discriminada", () => {
    const ir = buildUniversalIR({ prompt: "Crie um aplicativo de rotina semanal de hábitos com timer." });
    const invalid = structuredClone(ir) as any;
    delete invalid.application.routine.timerSeconds;
    const result = validateIR(invalid);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.join(" ")).toContain("timerSeconds");
  });
});
