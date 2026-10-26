/** Identidade por nicho (pura): termos, ícones e enquadramento de foto — evita cardápio/sacola/cabide fora do nicho. */
export type NicheId = "food" | "pharmacy" | "pet" | "drinks" | "fashion" | "flowers" | "market" | "gas" | "beauty" | "generic";
export type NicheVocab = {
  id: NicheId; menuIcon: string; menuLabel: string; bagIcon: string; bagLabel: string; search: string;
  ph: string; prepStep: string; staffIcon: string; emptyList: string; emptyBag: string;
};

const V = (id: NicheId, menuIcon: string, menuLabel: string, bagIcon: string, bagLabel: string, search: string, ph: string, prepStep: string, staffIcon: string): NicheVocab => ({
  id, menuIcon, menuLabel, bagIcon, bagLabel, search, ph, prepStep, staffIcon,
  emptyList: `Nenhum item em ${menuLabel.toLowerCase()}.`,
  emptyBag: `Sua ${bagLabel.toLowerCase()} está vazia.`.replace("Sua carrinho", "Seu carrinho"),
});

const VOCAB: Record<NicheId, NicheVocab> = {
  food: V("food", "🍔", "Cardápio", "🛍️", "Sacola", "Buscar no cardápio", "🍽️", "Na cozinha", "👨‍🍳"),
  pharmacy: V("pharmacy", "💊", "Produtos", "🧺", "Cesta", "Buscar medicamentos", "💊", "Em separação", "🧑‍⚕️"),
  pet: V("pet", "🐾", "Produtos", "🛒", "Carrinho", "Buscar rações e petiscos", "🐾", "Em separação", "🧑‍💼"),
  drinks: V("drinks", "🍺", "Catálogo", "🛒", "Carrinho", "Buscar bebidas e gelo", "🍾", "Separando pedido", "🧑‍💼"),
  fashion: V("fashion", "👕", "Coleção", "🛍️", "Sacola", "Buscar peças", "👕", "Em separação", "🧑‍💼"),
  flowers: V("flowers", "💐", "Arranjos", "🛒", "Carrinho", "Buscar flores e presentes", "🌸", "Montando arranjo", "🧑‍💼"),
  market: V("market", "🛒", "Produtos", "🛒", "Carrinho", "Buscar produtos", "🥬", "Em separação", "🧑‍💼"),
  gas: V("gas", "🛢️", "Produtos", "🛒", "Carrinho", "Buscar gás e água", "🛢️", "Em separação", "🧑‍💼"),
  beauty: V("beauty", "💄", "Produtos", "🛍️", "Sacola", "Buscar produtos de beleza", "💄", "Em separação", "🧑‍💼"),
  generic: V("generic", "📦", "Produtos", "🛒", "Carrinho", "Buscar produtos", "📦", "Em separação", "🧑‍💼"),
};

// Ordem = prioridade: nicho específico vence palavras genéricas ("entrega", "pedido").
const RULES: Array<[RegExp, NicheId]> = [
  [/\b(farm[aá]cia|drogaria|rem[eé]dios?|medicamentos?|suplementos?)\b/i, "pharmacy"],
  [/\b(pet\s?shop|ra[cç][aã]o|veterin[aá]ri[ao]|cachorro|gato)\b/i, "pet"],
  [/\b(disk[\s-]?g[aá]s|botij[aã]o|gal[aã]o|[aá]gua\s+mineral)\b/i, "gas"],
  [/\b(floricultura|flores|buqu[eê]s?)\b/i, "flowers"],
  [/\b(distribuidora|dep[oó]sito\s+de\s+bebidas|disk[\s-]?(cerveja|bebidas?)|adega)\b/i, "drinks"],
  [/\b(hortifr[uú]ti|mercadinho|mercearia|supermercado|a[cç]ougue)\b/i, "market"],
  [/\b(cosm[eé]ticos?|perfumaria|maquiagem|skincare)\b/i, "beauty"],
  [/\b(roupas?|moda|vestu[aá]rio|camisetas?|ternos?|vestidos?|streetwear|boutique)\b/i, "fashion"],
  [/\b(delivery\s+de\s+comida|card[aá]pio|lanchonete|hamburgueria|hamb[uú]rguer|pizzaria|restaurante|a[cç]a[ií]|marmit|sushi|doceria|padaria|lanche)\b/i, "food"],
];

export function nicheOf(prompt: string): NicheId {
  const p = String(prompt ?? "");
  return RULES.find(([re]) => re.test(p))?.[1] ?? "generic";
}

export function nicheVocab(prompt: string): NicheVocab { return VOCAB[nicheOf(prompt)]; }

/** Enquadramentos de foto por nicho. Cabide/tecido existe SÓ em moda. */
const ANGLES: Record<NicheId, string[]> = {
  fashion: ["three-quarter perspective view", "neatly folded flat lay from above showing fabric texture", "hung on a wooden hanger, front view", "close-up detail of cut, stitching and material", "side profile view", "styled flat lay with matching accessories"],
  pharmacy: ["sealed pharmaceutical box or bottle on a clean white clinical surface, front view", "three-quarter view of the sealed retail package", "blister pack or bottle next to its original box, clean studio", "supplement jar or bottle, label facing camera, clinical white background"],
  food: ["freshly served dish, appetizing close-up, three-quarter view", "top-down view of the served portion", "hero shot on a rustic table with warm light"],
  drinks: ["chilled bottle or can with condensation droplets, front view", "three-quarter view of the drink package on ice"],
  pet: ["retail pet product package, front view, clean studio", "pet food bag or toy, three-quarter view"],
  flowers: ["fresh flower arrangement, three-quarter view, soft light", "close-up of the bouquet petals and wrapping"],
  market: ["fresh grocery product, front view, clean studio", "three-quarter view of the product package"],
  gas: ["gas cylinder or water gallon product, front view, clean studio"],
  beauty: ["premium cosmetic bottle or jar, front view, elegant studio", "three-quarter view of the cosmetic packaging with soft reflections"],
  generic: ["front view of the product, clean studio", "three-quarter perspective view of the product"],
};
const BANNED_OUTSIDE_FASHION = /hanger|fabric|folded|stitching|mannequin|garment|clothing/i;

export function photoAngle(prompt: string, idx: number): string {
  const id = nicheOf(prompt);
  const list = ANGLES[id];
  const a = list[idx % list.length];
  return id !== "fashion" && BANNED_OUTSIDE_FASHION.test(a) ? ANGLES.generic[0] : a;
}

export function photoSubject(prompt: string): string {
  const id = nicheOf(prompt);
  if (id === "pharmacy") return "pharmacy retail product (medicine or supplement package), never clothing or apparel";
  if (id === "food") return "food item, never clothing";
  if (id === "fashion") return "fashion apparel item";
  return "retail product, never clothing or apparel";
}
