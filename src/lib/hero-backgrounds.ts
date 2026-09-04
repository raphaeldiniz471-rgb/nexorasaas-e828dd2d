import fundoBarbeariaCinematica from "@/assets/fundo-barbearia-cinematica.png.asset.json";
import fundoBarbeariaClassicaEscura from "@/assets/fundo-barbearia-classica-escura.jpg.asset.json";
import fundoCulinariaArdosia from "@/assets/fundo-culinaria-ardosia.jpeg.asset.json";
import fundoCulinariaRustica from "@/assets/fundo-culinaria-rustica.jpeg.asset.json";
import fundoBarbeariaAmb1 from "@/assets/fundo-barbearia-amb-1.jpg.asset.json";
import fundoBarbeariaAmb2 from "@/assets/fundo-barbearia-amb-2.jpg.asset.json";
import fundoBarbeariaAmb3 from "@/assets/fundo-barbearia-amb-3.jpg.asset.json";
import fundoBarbeariaAmb4 from "@/assets/fundo-barbearia-amb-4.jpg.asset.json";
import fundoBarbeariaAmb5 from "@/assets/fundo-barbearia-amb-5.jpg.asset.json";
import fundoPetshopGaleria1 from "@/assets/petshop/petshop-galeria-1.jpg.asset.json";
import fundoPetshopGaleria2 from "@/assets/petshop/petshop-galeria-2.jpg.asset.json";
import fundoPetshopGaleria3 from "@/assets/petshop/petshop-galeria-3.jpg.asset.json";
import fundoPetshopGaleria4 from "@/assets/petshop/petshop-galeria-4.jpg.asset.json";
import fundoPetshopGaleria5 from "@/assets/petshop/petshop-galeria-5.jpg.asset.json";
import fundoPetshopBoutique from "@/assets/petshop/petshop-boutique.jpg.asset.json";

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
  "pet",
  "pets",
  "veterinária",
  "veterinario",
  "veterinário",
  "clínica veterinária",
  "banho e tosa",
  "tosa",
  "cachorro",
  "gato",
  "ração",
  "racao",
  "animais",
  "pet care",
];
const PET_DARK_OVERLAY =
  "linear-gradient(90deg, rgba(7,8,10,0.94) 0%, rgba(7,8,10,0.78) 42%, rgba(7,8,10,0.26) 74%, rgba(7,8,10,0.08) 100%)";

export const HERO_BACKGROUNDS: HeroBackground[] = [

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
  {
    id: "petshop-galeria-1",
    label: "Petshop Galeria & Galgo",
    url: fundoPetshopGaleria1.url,
    description:
      "Parede de coleções e prateleiras iluminadas com produtos pet, um gato siamês e um galgo afegão — ambiente premium escuro.",
    niches: PET_NICHES,
    textSide: "left",
    overlay: PET_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "petshop-galeria-2",
    label: "Petshop Sala de Estar",
    url: fundoPetshopGaleria2.url,
    description:
      "Lounge aconchegante em tons de azul profundo com golden retriever e corgi descansando entre caminhas e plantas.",
    niches: PET_NICHES,
    textSide: "left",
    overlay: PET_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "petshop-galeria-3",
    label: "Petshop Recepção Noturna",
    url: fundoPetshopGaleria3.url,
    description:
      "Recepção moderna com prateleiras de produtos em luz âmbar e beagle ao lado da caixa de transporte — clima de clínica premium.",
    niches: PET_NICHES,
    textSide: "left",
    overlay: PET_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "petshop-galeria-4",
    label: "Petshop Estação de Banho",
    url: fundoPetshopGaleria4.url,
    description:
      "Estação de banho e tosa em inox com poodle sob pendente dourado — visual profissional e cinematográfico.",
    niches: PET_NICHES,
    textSide: "left",
    overlay: PET_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "petshop-galeria-5",
    label: "Petshop Noite na Cidade",
    url: fundoPetshopGaleria5.url,
    description:
      "Cães (bulldog, vizsla e border collie) em sala com janela panorâmica noturna e brinquedos interativos no piso de madeira.",
    niches: PET_NICHES,
    textSide: "left",
    overlay: PET_DARK_OVERLAY,
    tone: "dark",
  },
  {
    id: "petshop-boutique-madeira",
    label: "Petshop Boutique Madeira",
    url: fundoPetshopBoutique.url,
    description:
      "Boutique pet com piso de madeira clara, prateleiras de petiscos e acessórios, gato britânico em destaque à direita.",
    niches: PET_NICHES,
    textSide: "left",
    overlay: PET_DARK_OVERLAY,
    tone: "dark",
  },
];

export function findHeroBackground(id: string): HeroBackground | undefined {
  return HERO_BACKGROUNDS.find((b) => b.id === id);
}

/**
 * Escolhe um fundo compatível com o nicho do prompt.
 * LIBERDADE CRIATIVA: com o mesmo prompt, sorteia entre TODOS os fundos
 * compatíveis — o criador nunca repete sempre o mesmo ambiente.
 */
export function matchHeroBackground(...context: (string | undefined | null)[]): HeroBackground | undefined {
  const text = context.filter(Boolean).join(" ").toLowerCase();
  const matches = HERO_BACKGROUNDS.filter((b) => b.niches.some((n) => text.includes(n.toLowerCase())));
  // FUNDO SEMPRE: sem nicho compatível, o site ainda recebe um fundo do
  // catálogo — independentemente do prompt, nenhum site nasce sem fundo.
  const pool = matches.length ? matches : HERO_BACKGROUNDS;
  if (!pool.length) return undefined;
  return pool[Math.floor(Math.random() * pool.length)];
}

