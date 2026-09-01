import fundoBarbeariaCinematica from "@/assets/fundo-barbearia-cinematica.png.asset.json";
import fundoBarbeariaClassicaEscura from "@/assets/fundo-barbearia-classica-escura.jpg.asset.json";
import fundoCulinariaArdosia from "@/assets/fundo-culinaria-ardosia.jpeg.asset.json";
import fundoCulinariaRustica from "@/assets/fundo-culinaria-rustica.jpeg.asset.json";
import fundoBarbeariaAmb1 from "@/assets/fundo-barbearia-amb-1.jpg.asset.json";
import fundoBarbeariaAmb2 from "@/assets/fundo-barbearia-amb-2.jpg.asset.json";
import fundoBarbeariaAmb3 from "@/assets/fundo-barbearia-amb-3.jpg.asset.json";
import fundoBarbeariaAmb4 from "@/assets/fundo-barbearia-amb-4.jpg.asset.json";
import fundoBarbeariaAmb5 from "@/assets/fundo-barbearia-amb-5.jpg.asset.json";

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

export const HERO_BACKGROUNDS: HeroBackground[] = [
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

/** Escolhe automaticamente o fundo do catálogo compatível com o nicho do prompt. */
export function matchHeroBackground(...context: (string | undefined | null)[]): HeroBackground | undefined {
  const text = context.filter(Boolean).join(" ").toLowerCase();
  if (!text) return undefined;
  return HERO_BACKGROUNDS.find((b) => b.niches.some((n) => text.includes(n.toLowerCase())));
}
