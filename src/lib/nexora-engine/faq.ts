/**
 * FAQ ÚTIL — perguntas nascem de FATOS reais e de objeções concretas.
 * Sem fato, sem pergunta. Nunca "nosso atendimento é bom?".
 */
import type { Briefing, Strategy } from "./types";
import { prettyPhone } from "./facts";

export type FaqItem = { q: string; a: string; source: string };

export function buildFaq(b: Briefing, s: Strategy): FaqItem[] {
  const out: FaqItem[] = [];
  const brand = b.businessName ?? "a casa";

  if (b.serviceFacts.length) {
    const named = b.serviceFacts.map((x) => (x.price ? `${x.name} (${x.price})` : x.name));
    out.push({
      q: b.niche === "restaurante" ? "O que vocês servem?" : "Quais serviços vocês oferecem?",
      a: `${named.join(", ")}.`,
      source: "services",
    });
  } else if (b.services.length) {
    out.push({ q: "Quais serviços vocês oferecem?", a: `${b.services.join(", ")}.`, source: "services" });
  }

  const withPrice = b.serviceFacts.filter((x) => x.price);
  if (withPrice.length) {
    out.push({
      q: "Quanto custa?",
      a: `${withPrice.map((x) => `${x.name}: ${x.price}`).join(" · ")}.`,
      source: "prices",
    });
  }

  if (b.hoursLines.length) {
    out.push({ q: "Qual é o horário de funcionamento?", a: `${b.hoursLines.join(" · ")}.`, source: "hours" });
  }

  if (b.addressLines.length) {
    out.push({
      q: "Onde vocês ficam?",
      a: `${b.addressLines.join(", ")}${b.location && !b.addressLines.join(" ").includes(b.location) ? `, ${b.location}` : ""}.`,
      source: "address",
    });
  }

  if (b.contacts.whatsapp) {
    const verb = b.desiredAction === "agendar" ? "agendar um horário" : b.desiredAction === "comprar" ? "fazer um pedido" : "falar com a equipe";
    out.push({
      q: b.desiredAction === "agendar" ? "Como faço para agendar?" : "Como falo com vocês?",
      a: `Pelo WhatsApp ${prettyPhone(b.contacts.whatsapp)}: é só chamar para ${verb}.`,
      source: "whatsapp",
    });
  }

  if (b.differentials.length) {
    out.push({
      q: `Por que escolher ${brand}?`,
      a: `${b.differentials.join(". ")}.`,
      source: "differentials",
    });
  }

  if (b.processSteps.length) {
    out.push({ q: "Como funciona o atendimento?", a: `${b.processSteps.join(" → ")}.`, source: "process" });
  }

  if (out.length < 2 && s.valueProposition && b.services.length) {
    out.push({ q: "Preciso marcar antes?", a: `${s.valueProposition}. Fale com a equipe para confirmar a disponibilidade do dia.`, source: "strategy" });
  }

  return out.slice(0, 7);
}
