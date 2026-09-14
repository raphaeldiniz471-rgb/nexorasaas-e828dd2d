/**
 * CTA INTELIGENTE — hierarquia PRIMARY / SECONDARY / CONTEXTUAL.
 * O destino vem sempre do contato real informado; nunca de um link inventado.
 */
import type { Briefing, Strategy } from "./types";
import { prettyPhone } from "./facts";

export type CtaPlan = {
  version: "NGE_CTA_V1";
  channel: "whatsapp" | "phone" | "email" | "anchor";
  base: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
  /** Onde o CTA principal pode aparecer — evita repetir em toda seção. */
  allowedSections: string[];
  displayContact: string | null;
};

export function buildCtaPlan(b: Briefing, s: Strategy): CtaPlan {
  const wa = b.contacts.whatsapp;
  const explicitWaMessage = b.explicitCtas?.find((item) => item.target === "whatsapp" && item.message)?.message ?? null;
  const channel: CtaPlan["channel"] = wa ? "whatsapp" : b.contacts.phone ? "phone" : b.contacts.email ? "email" : "anchor";
  const base = wa
    ? `https://wa.me/${wa}${explicitWaMessage ? `?text=${encodeURIComponent(explicitWaMessage)}` : ""}`
    : b.contacts.phone
      ? `tel:+${b.contacts.phone}`
      : b.contacts.email
        ? `mailto:${b.contacts.email}`
        : "#contato";

  return {
    version: "NGE_CTA_V1",
    channel,
    base,
    primary: { label: s.ctaPrimary, href: base },
    secondary: { label: s.ctaSecondary, href: "#servicos" },
    allowedSections: ["hero", "cta", "contact"],
    displayContact: wa ? prettyPhone(wa) : b.contacts.phone ? prettyPhone(b.contacts.phone) : b.contacts.email ?? null,
  };
}

/** Link contextual: leva o serviço escolhido para a conversa. */
export function contextualHref(plan: CtaPlan, context: string, businessName?: string | null): string {
  if (plan.channel !== "whatsapp" || !context) return plan.base;
  if (/[?&]text=/.test(plan.base)) return plan.base;
  const msg = businessName ? `Olá! Vim pelo site da ${businessName} e quero ${context}.` : `Olá! Vim pelo site e quero ${context}.`;
  return `${plan.base}?text=${encodeURIComponent(msg)}`;
}

/** Rótulo contextual por serviço, mantendo o verbo da ação desejada. */
export function contextualLabel(action: string, serviceName: string): string {
  const verb = action === "comprar" ? "Comprar" : action === "orcamento" ? "Pedir orçamento de" : action === "agendar" ? "Agendar" : "Falar sobre";
  return `${verb} ${serviceName.toLowerCase()}`.slice(0, 48);
}
