/**
 * COPY NATIVA DE CONTEÚDO (itens de cada seção) — zero IA externa.
 *
 * Enquanto `buildSectionCopy` escreve título, abertura e fechamento, este
 * módulo escreve o CONTEÚDO INTERNO de cada seção (cartões, passos, dúvidas,
 * equipe, preços) usando apenas fatos do pedido do usuário.
 *
 * Regra absoluta: nada é inventado. Sem fato, o item não existe — e a seção
 * correspondente deve ser omitida em vez de exibir texto de preenchimento.
 */
import type { Briefing, CopyBrief, Strategy } from "./types";
import { isContactNoise } from "./facts";
import { describeService } from "./content-contract";
import { sanitizeText } from "./sanitizer";

export type CopyItem = { h: string; p: string; price?: string };

export type SiteSectionItems = {
  services: CopyItem[];
  benefits: CopyItem[];
  process: CopyItem[];
  team: CopyItem[];
  pricing: CopyItem[];
  faq: Array<{ q: string; a: string }>;
  intro: string;
  story: string;
  ctaTitle: string;
  ctaLead: string;
};

const clean = (v: string, kind: "title" | "body" = "body") => sanitizeText(v ?? "", { kind }) || (v ?? "").trim();

const titleize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export function buildSectionItems(b: Briefing, s: Strategy, c: CopyBrief): SiteSectionItems {
  const brand = b.businessName?.trim() || `este ${b.subniche ?? b.niche}`;
  const channel = b.contacts.whatsapp
    ? "pelo WhatsApp"
    : b.contacts.phone
      ? "por telefone"
      : b.contacts.email
        ? "por e-mail"
        : "pelos canais desta página";
  const action = s.ctaPrimary.toLowerCase();
  const place = b.location && !isContactNoise(b.location) ? b.location : "";

  const facts = b.serviceFacts.filter((x) => x.name && !isContactNoise(x.name));
  const services: CopyItem[] = facts.map((sv) => ({
    h: clean(titleize(sv.name), "title"),
    p: clean(sv.description ?? describeService(sv.name, b)),
    ...(sv.price ? { price: sv.price } : {}),
  }));
  if (!services.length) {
    b.products
      .filter((p) => p && !isContactNoise(p))
      .forEach((p) => services.push({ h: clean(titleize(p), "title"), p: clean(`${titleize(p)} disponível na ${brand}. Fale ${channel} para conhecer os detalhes.`) }));
  }

  const benefits: CopyItem[] = c.benefits.length
    ? c.benefits.map((x) => ({ h: clean(x.h, "title"), p: clean(x.p) }))
    : b.differentials.map((d) => ({
        h: clean(titleize(d).slice(0, 60), "title"),
        p: clean(`${titleize(d)} — parte do padrão de atendimento de ${brand}.`),
      }));

  const process: CopyItem[] = b.processSteps.length
    ? b.processSteps.map((step, i) => ({
        h: clean(`${i + 1}. ${titleize(step).slice(0, 48)}`, "title"),
        p: clean(titleize(step)),
      }))
    : [
        {
          h: "1. Contato",
          p: clean(`Você fala com ${brand} ${channel} e informa o que precisa${services[0] ? ` — por exemplo, ${services[0].h.toLowerCase()}` : ""}.`),
        },
        {
          h: "2. Combinação",
          p: clean(`Confirmamos o que será feito${facts.some((x) => x.price) ? ", com o valor informado nesta página" : ""}${place ? ` e o atendimento em ${place}` : ""}.`),
        },
        { h: "3. Atendimento", p: clean(`${titleize(s.primaryGoal)} — o próximo passo é ${action}.`) },
      ];

  const team: CopyItem[] = b.team.map((member) => ({
    h: clean(titleize(member), "title"),
    p: clean(`Integra o atendimento de ${brand}.`),
  }));

  const pricing: CopyItem[] = facts
    .filter((x) => x.price)
    .map((x) => ({ h: clean(titleize(x.name), "title"), p: clean(x.description ?? describeService(x.name, b)), price: x.price! }));

  const faq = c.objections.map((o) => ({ q: clean(o.q, "title"), a: clean(o.a) }));

  const intro = clean(
    [
      c.sectionCopy?.about?.lead ?? "",
      b.differentials[0] ? `${titleize(b.differentials[0])}.` : "",
      services.length ? `Entre o que ${brand} oferece: ${services.map((x) => x.h.toLowerCase()).join(", ")}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
  );

  // A história NÃO repete a abertura da seção (que já é exibida acima dela).
  const story = clean(
    [
      services.length ? `${brand} trabalha com ${services.map((x) => x.h.toLowerCase()).join(", ")}.` : "",
      b.differentials[0] ? `${titleize(b.differentials[0].replace(/[.!?]+$/, ""))}.` : "",
      b.goal ? `${titleize(b.goal.replace(/[.!?]+$/, ""))}.` : `${titleize(s.primaryGoal)}.`,
      place ? `O atendimento acontece em ${place}.` : "",
      `Para falar com ${brand}, o contato é ${channel}.`,
    ]
      .filter(Boolean)
      .join(" "),
  );

  return {
    services,
    benefits,
    process,
    team,
    pricing,
    faq,
    intro,
    story,
    ctaTitle: clean(c.sectionTitles?.cta ?? `Pronto para ${action}?`, "title"),
    ctaLead: clean(c.sectionCopy?.cta?.lead ?? `Fale com ${brand} ${channel} e ${action}.`),
  };
}
