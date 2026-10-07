/** Regras puras do Prospect Finder — só usam dados reais retornados pelo Google. */
export type LeadFacts = { site_status: string; rating: number | null; reviews: number | null; phone: string | null; hours: string[] | null; category: string | null; address: string | null };

const HIGH_TICKET = /(dent|odonto|clínic|clinic|advog|imobili|estétic|medic|hotel|escola|academia|veterin)/i;

export function opportunityScore(l: LeadFacts): number {
  let s = 0;
  if (l.site_status === "none") s += 40; else if (l.site_status === "problem") s += 25;
  const rv = l.reviews ?? 0, rt = l.rating ?? 0;
  if (rv >= 50) s += 15; else if (rv >= 20) s += 10; else if (rv >= 5) s += 5;
  if (rt >= 4.5) s += 10; else if (rt >= 4) s += 7; else if (rt > 0) s += 3;
  if (l.category && HIGH_TICKET.test(l.category)) s += 15; else s += 7;
  if (l.phone) s += 10;
  if (l.hours?.length) s += 5;
  if (l.address) s += 5;
  return Math.min(100, s);
}

export const scoreLabel = (n: number) => (n >= 75 ? "Alta oportunidade" : n >= 50 ? "Média oportunidade" : "Baixa oportunidade");
export const presence = (l: LeadFacts) => (l.site_status === "ok" && (l.reviews ?? 0) >= 20 ? "Boa" : l.site_status === "none" && (l.reviews ?? 0) < 10 ? "Fraca" : "Média");

export function approach(l: LeadFacts & { name: string }, channel: "whatsapp" | "email" | "instagram" | "ligacao"): string {
  const facts: string[] = [];
  if (l.rating && l.reviews) facts.push(`a nota ${l.rating.toFixed(1)} com ${l.reviews} avaliações no Google`);
  const gap = l.site_status === "none" ? "não encontrei um site oficial de vocês no Google" : l.site_status === "problem" ? "o site de vocês parece apresentar problemas de acesso ou segurança" : "dá para converter mais visitas do site em clientes";
  const elogio = facts.length ? `Vi ${facts[0]} — parabéns pelo trabalho. ` : "";
  const pitch = `${elogio}Notei que ${gap}. Ajudo negócios como ${l.name} a receber mais clientes pela internet.`;
  if (channel === "email") return `Assunto: Mais clientes para ${l.name}\n\nOlá, equipe ${l.name}!\n\n${pitch}\n\nPosso enviar uma proposta rápida, sem compromisso?\n\nAtenciosamente,`;
  if (channel === "ligacao") return `Roteiro:\n1. "Olá, falo com o responsável pelo ${l.name}?"\n2. ${pitch}\n3. "Teria 10 minutos esta semana para eu mostrar uma ideia?"\n4. Confirmar melhor dia e contato.`;
  if (channel === "instagram") return `Oi, pessoal do ${l.name}! ${pitch} Posso mandar uma ideia por aqui?`;
  return `Olá! Tudo bem? ${pitch} Posso te mandar uma proposta rápida por aqui?`;
}
