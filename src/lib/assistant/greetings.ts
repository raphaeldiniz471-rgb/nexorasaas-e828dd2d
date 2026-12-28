/**
 * Banco de saudações e respostas curtas do Assistente (puro, sem IA).
 * Separa a cortesia da pergunta real e responde de forma objetiva.
 */
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

type Period = "dia" | "tarde" | "noite" | null;

const OPENERS = [
  /^(opa|oi+|ola|eae|e ai|eai|salve|hey|hello|hi|fala|alo)\b/,
  /^(bom dia|boa tarde|boa noite|bom dia pra voce|boa tarde pra voce)\b/,
  /^(assistente|nexora)\b/,
];
const WELLBEING = [
  /^(tudo bem|tudo bom|tudo certo|tudo tranquilo|tudo joia|beleza|blz|suave)\b/,
  /^(como (voce|vc|tu) (esta|ta|vai)|como vai( voce)?|como esta|como ta|como estamos|voce esta bem|vc ta bem|ta tudo bem)\b/,
  /^(e (com )?voce|e vc)\b/,
];
const THANKS = /^(obrigad[oa]|valeu|vlw|brigad[oa]|muito obrigad[oa]|agradeco)\b/;
const BYE = /^(tchau|ate mais|ate logo|falou|ate amanha|boa noite e ate)\b/;

export type GreetingParse = {
  greeted: boolean;
  askedWellbeing: boolean;
  thanked: boolean;
  bye: boolean;
  period: Period;
  /** pergunta real após remover a cortesia ("" se só saudação) */
  rest: string;
};

export function parseGreeting(message: string): GreetingParse {
  let q = norm(message).replace(/\s+/g, " ").trim();
  const out: GreetingParse = { greeted: false, askedWellbeing: false, thanked: false, bye: false, period: null, rest: "" };
  const strip = () => { q = q.replace(/^[\s,.!?;:-]+/, ""); };
  for (let i = 0; i < 8; i++) {
    strip();
    const before = q;
    for (const r of OPENERS) {
      const m = q.match(r);
      if (m) {
        out.greeted = true;
        if (m[0].startsWith("bom dia")) out.period = "dia";
        else if (m[0].startsWith("boa tarde")) out.period = "tarde";
        else if (m[0].startsWith("boa noite")) out.period = "noite";
        q = q.slice(m[0].length);
      }
    }
    for (const r of WELLBEING) {
      const m = q.match(r);
      if (m) { out.askedWellbeing = true; q = q.slice(m[0].length); }
    }
    const t = q.match(THANKS); if (t) { out.thanked = true; q = q.slice(t[0].length); }
    const b = q.match(BYE); if (b) { out.bye = true; q = q.slice(b[0].length); }
    if (q === before) break;
  }
  strip();
  out.rest = q.replace(/^(e |entao |ai |me diz |me fala )/, "").trim();
  if (out.rest.replace(/[^a-z0-9]/g, "").length < 3) out.rest = "";
  return out;
}

export function isCourtesy(p: GreetingParse): boolean {
  return p.greeted || p.askedWellbeing || p.thanked || p.bye;
}

/** Abertura curta ("Bom dia! Tudo bem, sim."). */
export function courtesyLine(p: GreetingParse, name?: string): string {
  const who = name ? `, ${name}` : "";
  if (p.bye) return `Até mais${who}! Quando precisar, é só chamar.`;
  if (p.thanked && !p.greeted) return `Por nada${who}!`;
  const hello = p.period === "dia" ? "Bom dia" : p.period === "tarde" ? "Boa tarde" : p.period === "noite" ? "Boa noite" : "Olá";
  return `${hello}${who}!${p.askedWellbeing ? " Tudo bem, sim." : ""}`;
}

/** Resposta completa quando a mensagem é só cortesia. */
export function pureGreetingReply(p: GreetingParse, name?: string): string {
  if (p.bye) return courtesyLine(p, name);
  if (p.thanked && !p.greeted) return `${courtesyLine(p, name)} Precisa de mais alguma coisa?`;
  if (p.askedWellbeing) return `${courtesyLine(p, name).replace(" Tudo bem, sim.", "")} Tudo bem por aqui, e com você? Como posso ajudar?`;
  return `${courtesyLine(p, name)} Como posso ajudar?`;
}

export const PLANS_SUMMARY = [
  "Os planos da Nexora:",
  "- **Free:** 50 créditos/dia para criar e publicar.",
  "- **Pro:** 150 créditos/dia, 1 domínio grátis, prioridade alta e 15 dias de teste grátis.",
  "- **Pro+:** 300 créditos/dia, até 3 domínios e prioridade máxima.",
].join("\n");

export const NEXORA_SUMMARY =
  "A Nexora cria sites, SaaS e aplicativos com IA a partir de uma descrição, e tem um Assistente para tarefas, estudos e automações.";

/** Respostas curtas para perguntas frequentes sobre a Nexora. */
export function quickAnswer(question: string): string | null {
  const q = norm(question);
  if (/\b(planos?|assinatura|precos? (da|do) (nexora|plano)|quanto custa (a nexora|o pro|o plano))\b/.test(q) && !/\b(meu plano|plano de (estudo|aula|negocio|treino|acao))\b/.test(q)) return PLANS_SUMMARY;
  if (/\b(o que (e|faz) (a )?nexora|quem (e|eh) (a )?nexora|sobre a nexora)\b/.test(q)) return NEXORA_SUMMARY;
  if (/\b(quem (e|eh) voce|o que voce (faz|pode fazer)|quem e vc)\b/.test(q)) return "Sou o Assistente da Nexora: respondo dúvidas, organizo tarefas, crio materiais de estudo e automações.";
  return null;
}
