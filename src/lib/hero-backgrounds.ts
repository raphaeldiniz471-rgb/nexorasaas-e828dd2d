import fundoBarbeariaCinematica from "@/assets/fundo-barbearia-cinematica.png.asset.json";
import fundoBarbeariaClassicaEscura from "@/assets/fundo-barbearia-classica-escura.jpg.asset.json";
import fundoCulinariaArdosia from "@/assets/fundo-culinaria-ardosia.jpeg.asset.json";
import fundoCulinariaRustica from "@/assets/fundo-culinaria-rustica.jpeg.asset.json";
import fundoBarbeariaAmb1 from "@/assets/fundo-barbearia-amb-1.jpg.asset.json";
import fundoBarbeariaAmb2 from "@/assets/fundo-barbearia-amb-2.jpg.asset.json";
import fundoBarbeariaAmb3 from "@/assets/fundo-barbearia-amb-3.jpg.asset.json";
import fundoBarbeariaAmb4 from "@/assets/fundo-barbearia-amb-4.jpg.asset.json";
import fundoBarbeariaAmb5 from "@/assets/fundo-barbearia-amb-5.jpg.asset.json";
import fundoPetshopNoite1 from "@/assets/fundo-petshop-noite-1.jpg.asset.json";
import fundoPetshopNoite2 from "@/assets/fundo-petshop-noite-2.jpg.asset.json";
import fundoPetshopNoite3 from "@/assets/fundo-petshop-noite-3.jpg.asset.json";
import fundoPetshopNoite4 from "@/assets/fundo-petshop-noite-4.jpg.asset.json";
import fundoPetshopNoite5 from "@/assets/fundo-petshop-noite-5.jpg.asset.json";
import fundoPetshopNoite6 from "@/assets/fundo-petshop-noite-6.jpg.asset.json";

/**
 * FUNDOS — catálogo de fundos cinematográficos que o criador de sites da Nexora
 * pode aplicar no hero. A imagem é fixa; as palavras (eyebrow, título, subtítulo,
 * CTAs) continuam nascendo do prompt do usuário.
 */
export type HeroBackground = {
  id: string;
  label: string;
  url: string;
  description: string;
  niches: string[];
  /** Lado do texto sobre o fundo (o sujeito da foto fica do lado oposto). */
  textSide: "left" | "right";
  /** Overlay CSS aplicado por cima da foto para garantir contraste do texto. */
  overlay: string;
  tone: "dark" | "light";
};

const BARBER_NICHES = ["barbearia", "barbeiro", "barber", "barbershop", "corte masculino"];
const BARBER_DARK_OVERLAY =
  "linear-gradient(90deg, rgba(8,7,6,0.95) 0%, rgba(8,7,6,0.82) 40%, rgba(8,7,6,0.26) 72%, rgba(8,7,6,0.08) 100%)";

const PET_NICHES = [
  "petshop",
  "pet shop",
  "pet-shop",
  "pet",
  "pets",
  "veterinária",
  "veterinaria",
  "veterinário",
  "banho e tosa",
  "banhoetosa",
  "creche pet",
  "hotel pet",
  "grooming",
];
const PET_DARK_OVERLAY =
  "linear-gradient(90deg, rgba(8,8,10,0.95) 0%, rgba(8,8,10,0.82) 40%, rgba(8,8,10,0.28) 72%, rgba(8,8,10,0.1) 100%)";

export const HERO_BACKGROUNDS: HeroBackground[] = [
  {
    id: "petshop-noite-boutique",
    label: "Petshop Noite Boutique",
    url: fundoPetshopNoite1.url,
    description:
      "Parede de boutique pet à noite: coleiras, petiscos em potes iluminados e um galgo afegão descansando — clima escuro e sofisticado.",
    niches: PET_NICHES,
    textSide: "left",
    overlay: PET_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "petshop-noite-banho",
    label: "Petshop Noite Banho Premium",
    url: fundoPetshopNoite2.url,
    description:
      "Estação de banho premium em aço com poodle na mesa de tosa, pendente industrial e parede de pedra escura.",
    niches: PET_NICHES,
    textSide: "left",
    overlay: PET_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "petshop-noite-lounge",
    label: "Petshop Noite Lounge",
    url: fundoPetshopNoite3.url,
    description:
      "Lounge pet noturno com poltronas, gatos na janela, golden retriever e corgi relaxando sob luz quente de abajur.",
    niches: PET_NICHES,
    textSide: "left",
    overlay: PET_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "petshop-noite-clinica",
    label: "Petshop Noite Clínica Wellness",
    url: fundoPetshopNoite4.url,
    description:
      "Recepção de clínica wellness pet com balcão iluminado em verde-azulado, prateleiras de produtos e beagle ao lado da caixa transporte.",
    niches: PET_NICHES,
    textSide: "left",
    overlay: PET_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "petshop-noite-apartamento",
    label: "Petshop Noite Apartamento",
    url: fundoPetshopNoite5.url,
    description:
      "Sala noturna com vista para a cidade: border collie, vizsla e buldogue francês entre brinquedos — piso de madeira e vidro.",
    niches: PET_NICHES,
    textSide: "left",
    overlay: PET_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "petshop-noite-loja",
    label: "Petshop Noite Loja Completa",
    url: fundoPetshopNoite6.url,
    description:
      "Loja pet de luxo em madeira escura: prateleiras iluminadas, sofá de couro, gato cinza em destaque e cão dormindo na caminha.",
    niches: PET_NICHES,
    textSide: "left",
    overlay: PET_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "barbearia-luxo-dourada",
    label: "Barbearia Luxo Dourada",
    url: fundoBarbeariaAmb1.url,
    description: "Salão escuro com espelhos dourados, poltronas de couro capitonê e luz quente.",
    niches: BARBER_NICHES,
    textSide: "left",
    overlay: BARBER_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "barbearia-industrial-neon",
    label: "Barbearia Industrial Neon",
    url: fundoBarbeariaAmb2.url,
    description: "Ambiente industrial de concreto com neon azul e névoa cinematográfica.",
    niches: BARBER_NICHES,
    textSide: "left",
    overlay:
      "linear-gradient(90deg, rgba(6,10,16,0.94) 0%, rgba(6,10,16,0.78) 42%, rgba(6,10,16,0.24) 74%, rgba(6,10,16,0.08) 100%)",
    tone: "dark",
  },
  {
    id: "barbearia-vintage-mogno",
    label: "Barbearia Vintage Mogno",
    url: fundoBarbeariaAmb3.url,
    description: "Barbearia clássica em mogno com cadeiras vermelhas e luminárias de cobre.",
    niches: BARBER_NICHES,
    textSide: "left",
    overlay: BARBER_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "barbearia-nordica-clara",
    label: "Barbearia Nórdica Clara",
    url: fundoBarbeariaAmb4.url,
    description: "Espaço claro em madeira e verde musgo com luz natural — ideal para textos escuros.",
    niches: BARBER_NICHES,
    textSide: "right",
    overlay:
      "linear-gradient(270deg, rgba(250,249,246,0.95) 0%, rgba(250,249,246,0.8) 42%, rgba(250,249,246,0.24) 74%, rgba(250,249,246,0.06) 100%)",
    tone: "light",
  },
  {
    id: "barbearia-espelhos-halo",
    label: "Barbearia Espelhos Halo",
    url: fundoBarbeariaAmb5.url,
    description: "Salão amplo e escuro com espelhos circulares iluminados e piso polido.",
    niches: BARBER_NICHES,
    textSide: "left",
    overlay: BARBER_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "barbearia-cinematica",
    label: "Barbearia Cinematográfica",
    url: fundoBarbeariaCinematica.url,
    description:
      "Barbeiro em ação sob luz quente, lado direito ocupado e lado esquerdo escuro — feito para título e CTA à esquerda.",
    niches: ["barbearia", "barbeiro", "barber", "barbershop"],
    textSide: "left",
    overlay:
      "linear-gradient(90deg, rgba(8,7,6,0.94) 0%, rgba(8,7,6,0.82) 38%, rgba(8,7,6,0.18) 68%, rgba(8,7,6,0.05) 100%)",
    tone: "dark",
  },
  {
    id: "barbearia-classica-escura",
    label: "Barbearia Clássica Escura",
    url: fundoBarbeariaClassicaEscura.url,
    description:
      "Ambiente clássico de barbearia com luzes pendentes douradas, espelhos e madeira escura — sujeito à direita, texto à esquerda.",
    niches: ["barbearia", "barbeiro", "barber", "barbershop", "corte masculino", "gentleman's club"],
    textSide: "left",
    overlay:
      "linear-gradient(90deg, rgba(8,7,6,0.96) 0%, rgba(8,7,6,0.84) 40%, rgba(8,7,6,0.28) 70%, rgba(8,7,6,0.08) 100%)",
    tone: "dark",
  },
  {
    id: "culinaria-ardosia",
    label: "Culinária Ardósia Escura",
    url: fundoCulinariaArdosia.url,
    description:
      "Ingredientes frescos emoldurando uma ardósia escura, com centro livre — ideal para título centralizado ou à esquerda.",
    niches: [
      "culinária",
      "culinaria",
      "gastronom",
      "restaurante",
      "chef",
      "cozinha",
      "comida",
      "food",
      "bistrô",
      "bistro",
      "delivery de comida",
    ],
    textSide: "left",
    overlay:
      "linear-gradient(90deg, rgba(10,10,10,0.9) 0%, rgba(10,10,10,0.72) 42%, rgba(10,10,10,0.24) 74%, rgba(10,10,10,0.08) 100%)",
    tone: "dark",
  },
  {
    id: "culinaria-rustica",
    label: "Culinária Mesa Rústica",
    url: fundoCulinariaRustica.url,
    description:
      "Mesa de madeira rústica com ingredientes nas bordas e centro limpo — luz natural, ideal para títulos escuros.",
    niches: [
      "padaria",
      "confeitaria",
      "doceria",
      "bakery",
      "panificadora",
      "cafeteria",
      "receita",
      "pizzaria",
    ],
    textSide: "left",
    overlay:
      "linear-gradient(90deg, rgba(255,252,246,0.94) 0%, rgba(255,252,246,0.78) 44%, rgba(255,252,246,0.3) 76%, rgba(255,252,246,0.1) 100%)",
    tone: "light",
  },
];

export function findHeroBackground(id: string): HeroBackground | undefined {
  return HERO_BACKGROUNDS.find((b) => b.id === id);
}

const deaccent = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Conta ocorrências do termo respeitando início de palavra.
 * Sem isso, "apetite"/"petiscos"/"competência" casavam com o nicho "pet" e o
 * site de culinária nascia com fundo de petshop.
 */
function termHits(text: string, term: string): number {
  const t = deaccent(term).trim();
  if (!t) return 0;
  // Termos curtos e ambíguos ("pet", "food", "chef") exigem palavra inteira;
  // termos longos ("gastronom", "barbear") funcionam como prefixo.
  const tail = t.length <= 5 ? "([^a-z0-9]|$)" : "";
  const rx = new RegExp(`(^|[^a-z0-9])${escapeRx(t)}${tail}`, "g");
  return (text.match(rx) ?? []).length;
}

/**
 * Escolhe um fundo compatível com o nicho do prompt.
 * DETERMINÍSTICO: o mesmo contexto sempre retorna o mesmo fundo. Esta função
 * também roda a cada carregamento do site publicado — sorteio aqui fazia o
 * visual do site mudar sozinho entre uma visita e outra. A variedade entre
 * projetos continua: contextos diferentes caem em fundos diferentes.
 *
 * O nicho declarado (primeiros argumentos) pesa muito mais do que o texto
 * corrido da página, e só o nicho vencedor concorre aos fundos.
 */
export function matchHeroBackground(...context: (string | undefined | null)[]): HeroBackground | undefined {
  const parts = context.filter(Boolean).map((c) => deaccent(String(c)));
  if (!parts.length) return undefined;
  const text = parts.join(" ");
  if (!text.trim()) return undefined;

  // Peso: quanto mais cedo o contexto (nicho declarado), mais decisivo.
  const weights = parts.map((_, i) => (i === 0 ? 12 : i === 1 ? 6 : 1));

  let best: { bg: HeroBackground; score: number } | null = null;
  const scored: Array<{ bg: HeroBackground; score: number }> = [];
  for (const bg of HERO_BACKGROUNDS) {
    let score = 0;
    for (const n of bg.niches) {
      const len = deaccent(n).length;
      parts.forEach((part, i) => {
        const hits = termHits(part, n);
        if (hits) score += hits * (weights[i] ?? 1) * (len >= 6 ? 2 : 1);
      });
    }
    if (score > 0) scored.push({ bg, score });
    if (score > 0 && (!best || score > best.score)) best = { bg, score };
  }
  if (!best) return undefined;

  // Empate real → escolha determinística entre os fundos do mesmo nicho vencedor.
  const top = scored.filter((s) => s.score === best!.score).map((s) => s.bg);
  if (top.length === 1) return top[0];
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return top[hash % top.length];
}


