import fundoBarbeariaCinematica from "@/assets/fundo-barbearia-cinematica.png.asset.json";
import fundoCulinariaArdosia from "@/assets/fundo-culinaria-ardosia.jpeg.asset.json";
import fundoCulinariaRustica from "@/assets/fundo-culinaria-rustica.jpeg.asset.json";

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
