/**
 * NEXORA — ACERVO CURADO POR NICHO.
 * Imagens próprias (CDN Lovable) usadas com prioridade sobre o Pexels.
 */
import b1 from "@/assets/barbearia/barbearia-1.jpg.asset.json";
import b2 from "@/assets/barbearia/barbearia-2.jpg.asset.json";
import b3 from "@/assets/barbearia/barbearia-3.jpg.asset.json";
import b4 from "@/assets/barbearia/barbearia-4.jpg.asset.json";
import b5 from "@/assets/barbearia/barbearia-5.jpg.asset.json";
import b6 from "@/assets/barbearia/barbearia-6.jpg.asset.json";
import b7 from "@/assets/barbearia/barbearia-7.jpg.asset.json";
import b8 from "@/assets/barbearia/barbearia-8.jpg.asset.json";
import b9 from "@/assets/barbearia/barbearia-9.jpg.asset.json";

export type CuratedImage = {
  url: string;
  description: string;
  tags: string[];
};

export const CURATED_NICHE_IMAGES: Record<string, CuratedImage[]> = {
  barbearia: [
    { url: b1.url, description: "Corte masculino com máquina em detalhe", tags: ["corte", "maquina", "degrade"] },
    { url: b2.url, description: "Barbeiro aparando a barba com tesoura", tags: ["barba", "tesoura", "barbeiro"] },
    { url: b3.url, description: "Barba sendo preparada com pincel e espuma", tags: ["barba", "espuma", "ritual"] },
    { url: b4.url, description: "Toalha quente relaxante no cliente", tags: ["toalha", "relax", "spa"] },
    { url: b5.url, description: "Ferramentas clássicas de barbearia na bancada", tags: ["navalha", "pente", "produtos"] },
    { url: b6.url, description: "Resultado de degradê masculino perfeito", tags: ["degrade", "resultado", "cabelo"] },
    { url: b7.url, description: "Cadeira clássica no ambiente da barbearia", tags: ["ambiente", "cadeira", "interior"] },
    { url: b8.url, description: "Produto de finalização nas mãos do barbeiro", tags: ["produto", "pomada", "detalhe"] },
    { url: b9.url, description: "Barba finalizada na navalha", tags: ["navalha", "barba", "acabamento"] },
  ],
};

export function curatedImagesFor(niche: string): CuratedImage[] {
  return CURATED_NICHE_IMAGES[niche] ?? [];
}
