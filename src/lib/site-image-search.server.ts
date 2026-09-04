import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { pickBankImages, pickCachedBankImages } from "./media-bank.server";
import { getActiveUserAssets } from "./user-assets";


type SearchImage = {
  title?: string;
  imageUrl?: string;
  url?: string;
  imageWidth?: number;
  imageHeight?: number;
};

const BLOCKED_HOSTS = [
  "alamy.com",
  "dreamstime.com",
  "gettyimages.com",
  "shutterstock.com",
  "instagram.com",
  "facebook.com",
  "pinterest.com",
  "depositphotos.com",
  "stock.adobe.com",
];

const PREFERRED_HOSTS = [
  "images.unsplash.com",
  "images.pexels.com",
  "cdn.pixabay.com",
  "googleusercontent.com",
  "unsplash.com",
  "pexels.com",
  "pixabay.com",
];

// Genéricos — só usados como último recurso quando não há nicho detectado.
const FALLBACK_IMAGES = [
  "https://images.unsplash.com/photo-1497366216548-37526070297c?w=2400&q=90&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=2400&q=90&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=2400&q=90&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=2400&q=90&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=2400&q=90&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=2400&q=90&auto=format&fit=crop",
];

// ─── Catálogo por nicho (queries + tokens de relevância + fallbacks curados) ───
type NichePack = {
  queries: string[];
  relevant: string[];
  fallbacks: string[];
  strictCurated?: boolean;
};

const NICHE_HINTS: Record<string, string[]> = {
  barbearia: ["barbearia", "barber", "barbeiro", "corte masculino", "fade", "navalha", "barba"],
  salao: ["salão de beleza", "cabeleireiro", "manicure", "estética facial", "maquiagem profissional"],
  restaurante: ["gastronomia premium", "bistrô sofisticado", "chef de cozinha", "prato gourmet", "jantar elegante"],
  veterinaria: ["clínica veterinária", "médico veterinário", "exame pet", "hospital animal"],
  pet: ["pet shop", "banho e tosa profissional", "acessórios pet", "estética animal"],
  academia: ["academia moderna", "treino funcional", "personal trainer", "musculação", "crossfit studio"],
  clinica: ["clínica médica", "consultório odontológico", "dentista", "exame clínico", "atendimento médico"],
  ecommerce: ["loja virtual premium", "entrega rápida", "unboxing experience", "produtos de qualidade"],
  advogado: ["escritório de advocacia", "advogado associado", "direito civil", "consultoria jurídica"],
  imobiliaria: ["imóveis de luxo", "apartamento moderno", "corretor de imóveis", "venda e aluguel"],
  curso: ["educação online", "plataforma de cursos", "estudante focado", "mentoria profissional"],
  agencia: ["agência de marketing", "estúdio criativo", "estratégia digital", "branding design"],
  saas: ["interface de software", "dashboard analítico", "tecnologia cloud", "plataforma digital"],
};


// Tokens PROIBIDOS por nicho. Se aparecerem no title/url da imagem candidata,
// rejeitamos imediatamente — impede vazamento cross-niche (ex.: cozinha em vet).
const NICHE_BLOCKLIST: Record<string, string[]> = {
  veterinaria: ["comida", "restaurante", "cozinha", "chef", "pizza", "hambúrguer", "barbearia", "academia", "escritório"],
  pet: ["restaurante", "cozinha", "chef", "barbearia", "academia", "hospital humano"],
  restaurante: ["cachorro", "gato", "veterinário", "academia", "barbearia", "escritório corporativo", "dashboard"],
  barbearia: ["comida", "cozinha", "chef", "animal", "pet", "academia", "dashboard", "salão feminino"],
  salao: ["comida", "chef", "animal", "pet", "academia", "dashboard", "barba masculina"],
  academia: ["comida gordurosa", "cozinha", "chef", "animal", "pet", "barbearia", "dashboard"],
  clinica: ["comida", "cozinha", "chef", "barbearia", "academia", "restaurante", "balada"],
  imobiliaria: ["comida", "cozinha industrial", "barbearia", "animal", "pet", "academia", "fábrica"],
  advogado: ["comida", "cozinha", "chef", "barbearia", "animal", "pet", "academia", "parque de diversões"],
  saas: ["comida caseira", "cozinha", "chef", "barbearia", "animal", "pet", "restaurante tradicional"],
  agencia: ["comida", "cozinha", "chef", "barbearia", "animal", "pet", "fábrica industrial"],
};


const NICHE_PACKS: Record<string, NichePack> = {
  curso_vendas: {
    queries: [
      "online sales course instructor teaching business growth",
      "entrepreneur holding cash money sales success",
      "business revenue chart going up laptop",
      "sales training workshop people learning",
      "dollar bills financial growth strategy",
      "mentor teaching online sales marketing",
    ],
    strictCurated: true,
    relevant: ["sales", "sell", "selling", "money", "cash", "dollar", "revenue", "profit", "chart", "growth", "business", "marketing", "entrepreneur", "course", "training", "renda", "reais"],
    fallbacks: [
      "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1553729459-efe14ef6055d?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1579621970588-a35d0e7ab9b6?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1579532537598-459ecdaf39cc?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1633158829585-23ba8f7c8caf?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  culinaria: {
    queries: [
      "chef cooking in professional kitchen",
      "cooking class people learning in kitchen",
      "hands preparing food culinary course",
      "chef plating dish restaurant kitchen",
      "home cooking lesson fresh ingredients",
      "culinary students chef instructor kitchen",
    ],
    relevant: ["chef", "cooking", "cook", "kitchen", "culinary", "food", "recipe", "ingredients", "dish", "restaurant", "cozinha", "culinaria"],
    fallbacks: [
      "https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1556911220-bff31c812dba?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1507048331197-7d4ac70811cf?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600891964599-f61ba0e24092?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1466637574441-749b8f19452f?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1495521821757-a1efb6729352?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1543353071-10c8ba85a904?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  barbearia: {
    queries: [
      "luxury barber shop interior",
      "barber cutting hair fade haircut",
      "professional barber beard grooming",
      "premium barbershop chair vintage",
      "barber tools straight razor scissors",
      "men hairstyle masculine grooming",
    ],
    relevant: ["barber", "barbershop", "barbearia", "haircut", "fade", "beard", "barba", "shave", "razor", "grooming", "men hair"],
    fallbacks: [
      "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  salao: {
    queries: [
      "luxury beauty salon interior",
      "hair stylist working salon",
      "professional makeup artist",
      "manicure nail salon close up",
      "hair coloring salon women",
      "beauty treatment spa salon",
    ],
    relevant: ["salon", "salão", "hair", "stylist", "makeup", "manicure", "nail", "beauty", "spa", "cabelo", "estetica", "estética"],
    fallbacks: [
      "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1610992015732-2449b76344bc?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  restaurante: {
    queries: [
      "gourmet restaurant interior cozy",
      "chef cooking gourmet plate",
      "fine dining table setup",
      "restaurant food photography close up",
      "italian pasta gourmet dish",
      "modern restaurant bar ambient",
    ],
    relevant: ["restaurant", "restaurante", "chef", "food", "dish", "plate", "dining", "kitchen", "gourmet", "cafe", "bistro", "pizza", "burger", "pasta", "comida"],
    fallbacks: [
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  veterinaria: {
    queries: [
      "veterinarian examining dog stethoscope clinic",
      "veterinarian with cat modern clinic",
      "vet doctor checkup puppy exam table",
      "modern veterinary clinic interior clean",
      "veterinary technology software pet care",
      "happy healthy dog vet consultation",
    ],
    strictCurated: true,
    relevant: ["vet", "veterinary", "veterinarian", "clinic", "dog", "puppy", "cat", "kitten", "pet", "animal", "stethoscope", "checkup", "cachorro", "gato", "veterin"],
    fallbacks: [
      "https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1584134239909-eb4800257d6a?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1591946614720-90a587da4a36?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1587560699334-cc4ff634909a?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  pet: {
    queries: [
      "professional dog grooming",
      "pet shop interior clean",
      "happy dog bath grooming",
      "pet care toys accessories",
      "puppy cat playing pet store",
      "premium pet products shelf",
    ],
    relevant: ["dog", "puppy", "cat", "kitten", "pet", "grooming", "animal", "petshop", "cachorro", "gato"],
    fallbacks: [
      "https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1450778869180-41d0601e046e?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  academia: {
    queries: [
      "modern gym workout interior",
      "personal trainer coaching client",
      "fitness training weights",
      "crossfit athlete training",
      "gym equipment dumbbells dark",
      "woman fitness running treadmill",
    ],
    relevant: ["gym", "fitness", "workout", "training", "trainer", "crossfit", "dumbbell", "barbell", "athlete", "muscle", "exercise", "academia", "treino"],
    fallbacks: [
      "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  clinica: {
    queries: [
      "modern medical clinic interior",
      "dentist treating patient",
      "doctor consulting patient",
      "physiotherapy treatment session",
      "medical professional smiling",
      "clean dental clinic chair",
    ],
    relevant: ["clinic", "clínica", "doctor", "medical", "dentist", "dental", "patient", "hospital", "health", "physio", "nurse", "médic", "odonto"],
    fallbacks: [
      "https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1606811971618-4486d14f3f99?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  ecommerce: {
    queries: [
      "ecommerce product photography",
      "online shopping packaging",
      "generic product flat lay no clothing",
      "modern ecommerce checkout packaging",
      "happy customer unboxing",
      "premium product studio shot no fashion",
    ],
    relevant: ["product", "shopping", "ecommerce", "retail", "package", "delivery", "store", "shop", "checkout", "unboxing"],
    fallbacks: [
      "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1556742502-ec7c0e9f34b1?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1563013544-824ae1b704d3?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  advogado: {
    queries: [
      "elegant law firm office",
      "lawyer consulting client desk",
      "law books gavel close up",
      "professional lawyer portrait suit",
      "courthouse columns architecture",
      "legal documents signing contract",
    ],
    relevant: ["lawyer", "law", "legal", "attorney", "court", "justice", "gavel", "advog", "jurídic", "juridic", "contract"],
    fallbacks: [
      "https://images.unsplash.com/photo-1589994965851-a8f479c573a9?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1505664194779-8beaceb93744?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  imobiliaria: {
    queries: [
      "luxury modern house exterior",
      "real estate agent showing home",
      "elegant apartment interior design",
      "modern living room real estate",
      "house keys handover",
      "premium villa pool architecture",
    ],
    relevant: ["house", "home", "apartment", "real estate", "property", "interior", "villa", "imóv", "imov", "casa", "apartamento"],
    fallbacks: [
      "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  curso: {
    queries: [
      "online course student laptop",
      "instructor recording video lesson",
      "person studying notebook focused",
      "online learning home setup",
      "successful student celebrating",
      "books and laptop study desk",
    ],
    relevant: ["student", "study", "course", "learning", "education", "class", "lesson", "tutorial", "ebook", "mentor", "curso"],
    fallbacks: [
      "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1571260899304-425eee4c7efc?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1488190211105-8b0e65b80b4e?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  agencia: {
    queries: [
      "creative marketing agency team",
      "digital marketing dashboard analytics",
      "designer working creative studio",
      "branding strategy whiteboard session",
      "social media content creation",
      "modern creative studio collaboration",
    ],
    relevant: ["marketing", "agency", "creative", "design", "branding", "studio", "campaign", "social media", "ads", "digital"],
    fallbacks: [
      "https://images.unsplash.com/photo-1552664730-d307ca884978?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1556761175-b413da4baf72?w=2400&q=90&auto=format&fit=crop",
    ],
  },
  saas: {
    queries: [
      "saas dashboard ui screen",
      "software analytics interface laptop",
      "modern tech startup workspace",
      "data visualization charts dark ui",
      "developer coding screen",
      "product team collaboration tech",
    ],
    relevant: ["dashboard", "saas", "software", "ui", "interface", "analytics", "tech", "startup", "code", "app", "data"],
    fallbacks: [
      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1551434678-e076c223a692?w=2400&q=90&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1499951360447-b19be8fe80f5?w=2400&q=90&auto=format&fit=crop",
    ],
  },
};

// Quando o nicho NÃO é empresarial, bloqueamos qualquer foto corporativa.
const NON_BUSINESS_NICHES = new Set([
  "barbearia", "salao", "restaurante", "pet", "veterinaria", "academia", "clinica", "ecommerce", "imobiliaria",
]);
const CORPORATE_BLOCKLIST = [
  "office", "coworking", "meeting", "boardroom", "conference room", "corporate",
  "business meeting", "workspace office", "cubicle", "skyscraper", "suit and tie",
];

function detectNicheFromQueries(queries: string[], mood?: string): string | null {
  const blob = `${queries.join(" ")} ${mood ?? ""}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/\b(curso|course|mentoria|training|treinamento|aula|infoproduto)\b/.test(blob) && /\b(venda|vendas|vender|sales|selling|dinheiro|dolar|lucro|faturamento|receita|revenue|profit|cash|money|reais|renda|ganhar)\b/.test(blob)) return "curso_vendas";
  if (/\b(culin[áa]ria|cozinha|chef|receita|gastronomia|cooking|culinary|kitchen|recipe)\b/.test(blob)) return "culinaria";
  // Veterinária vem ANTES de pet — mais específico.
  if (/\b(veterin|vet clinic|veterinary|veterinarian)\b/.test(blob)) return "veterinaria";
  for (const [niche, hints] of Object.entries(NICHE_HINTS)) {
    if (hints.some((h) => blob.includes(h))) return niche;
  }
  if (/\bbarber|barbershop\b/.test(blob)) return "barbearia";
  if (/\bsalon|hair stylist|makeup\b/.test(blob)) return "salao";
  if (/\brestaurant|chef|gourmet|dining\b/.test(blob)) return "restaurante";
  if (/\bpet|grooming|dog|cat\b/.test(blob)) return "pet";
  if (/\bgym|fitness|workout|crossfit\b/.test(blob)) return "academia";
  if (/\bclinic|dentist|doctor|medical\b/.test(blob)) return "clinica";
  if (/\blaw|lawyer|attorney|legal\b/.test(blob)) return "advogado";
  if (/\breal estate|property\b/.test(blob)) return "imobiliaria";
  if (/\bsaas|dashboard|software\b/.test(blob)) return "saas";
  if (/\becommerce|product|shop\b/.test(blob)) return "ecommerce";
  return null;
}

function isRelevantToNiche(image: SearchImage, niche: string | null): boolean {
  if (!niche) return true;
  const pack = NICHE_PACKS[niche];
  if (!pack) return true;
  const hay = `${image.title ?? ""} ${image.url ?? ""} ${image.imageUrl ?? ""}`.toLowerCase();
  // Blocklist específica do nicho — rejeita cross-niche (ex: cozinha em vet).
  const blocked = NICHE_BLOCKLIST[niche];
  if (blocked && blocked.some((b) => hay.includes(b))) return false;
  if (niche === "curso_vendas" && /fashion|moda|clothing|clothes|apparel|boutique|handbag|purse|bag|bags|dress|runway|model|shoe|shoes|loja de roupa|roupa|bolsa/.test(hay)) return false;
  if (NON_BUSINESS_NICHES.has(niche)) {
    if (CORPORATE_BLOCKLIST.some((b) => hay.includes(b))) return false;
  }
  const hasText = (image.title ?? "").trim().length > 4;
  if (!hasText) return true;
  return pack.relevant.some((t) => hay.includes(t));
}

/**
 * Camada de interpretação visual — obrigatória antes de gerar imagens.
 * Recebe briefing/prompt do projeto e retorna contexto estruturado:
 * nicho, público, objetivo, elementos obrigatórios e proibidos.
 * Usado por geradores (site, landing, SaaS) para forçar coerência visual.
 */
export interface VisualBrief {
  niche: string | null;
  audience: string;
  goal: "venda" | "apresentacao" | "captura" | "dashboard" | "aplicativo" | "institucional";
  mustInclude: string[];
  mustExclude: string[];
  curatedQueries: string[];
}

export function interpretVisualBrief(input: {
  prompt?: string;
  niche?: string;
  audience?: string;
  goal?: string;
  queries?: string[];
  mood?: string;
}): VisualBrief {
  const raw = `${input.prompt ?? ""} ${input.niche ?? ""} ${(input.queries ?? []).join(" ")} ${input.mood ?? ""}`;
  const niche = input.niche && NICHE_PACKS[input.niche]
    ? input.niche
    : detectNicheFromQueries([raw], input.mood);
  const pack = niche ? NICHE_PACKS[niche] : null;
  const goalRaw = (input.goal ?? "").toLowerCase();
  const goal: VisualBrief["goal"] =
    /venda|checkout|comprar/.test(goalRaw) ? "venda" :
    /captur|lead|form/.test(goalRaw) ? "captura" :
    /dashboard|painel|admin/.test(goalRaw) ? "dashboard" :
    /app|aplicativo|mobile/.test(goalRaw) ? "aplicativo" :
    /apresent|portfolio|sobre/.test(goalRaw) ? "apresentacao" : "institucional";
  return {
    niche,
    audience: input.audience ?? "público-alvo do nicho",
    goal,
    mustInclude: pack?.relevant ?? [],
    mustExclude: (niche ? NICHE_BLOCKLIST[niche] : undefined) ?? [],
    curatedQueries: pack?.queries ?? (input.queries ?? []),
  };
}

/**
 * Valida se uma imagem representa claramente o nicho pedido.
 * Retorna reason quando reprovada — o gerador deve regenerar com contexto mais específico.
 */
export function validateImageForNiche(
  image: { title?: string; url?: string; imageUrl?: string },
  niche: string | null,
): { ok: true } | { ok: false; reason: string } {
  if (!niche) return { ok: true };
  if (!isRelevantToNiche(image, niche)) {
    const blocked = NICHE_BLOCKLIST[niche] ?? [];
    return { ok: false, reason: `Imagem não representa o nicho "${niche}". Termos proibidos: ${blocked.slice(0, 5).join(", ")}` };
  }
  return { ok: true };
}

/**
 * Sales Page Intelligence — seleção síncrona de imagens contextuais por nicho.
 * Consulta a curadoria interna (NICHE_PACKS) e retorna 3 imagens distintas
 * (hero / benefits / features). Usado pelo UI Composer no pipeline SaaS.
 */
export function pickNicheImages(nicheHint?: string | null, variant?: string | number): {
  hero?: string; benefits?: string; features?: string;
} {
  // ANEXOS DO USUÁRIO — prioridade absoluta sobre banco/curadoria.
  const userAssets = getActiveUserAssets();
  if (userAssets.length) {
    const pick = (i: number) => userAssets[i % userAssets.length]!;
    return { hero: pick(0), benefits: pick(1), features: pick(2) };
  }
  const key = (nicheHint ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const slug =
    /veterin/.test(key) ? "veterinaria" :
    /petshop|pet\s?shop|banho e tosa/.test(key) ? "pet" :
    /barb/.test(key) ? "barbearia" :
    /salao|salão|cabeleire|manicure|estetic/.test(key) ? "salao" :
    /restaur|pizzaria|lanchon|hambur/.test(key) ? "restaurante" :
    /academ|gym|crossfit|fitness/.test(key) ? "academia" :
    /clinic|dentist|odonto|fisioter|psicolog|medic/.test(key) ? "clinica" :
    /advog|juridic|jurídic/.test(key) ? "advogado" :
    /imob|imov|imóv/.test(key) ? "imobiliaria" :
    /agenc|marketing/.test(key) ? "agencia" :
    /curso|mentor|treinamento|ebook/.test(key) ? "curso" :
    /ecommerce|loja/.test(key) ? "ecommerce" :
    NICHE_PACKS[key] ? key : "saas";
  const pack = NICHE_PACKS[slug];
  // Banco nativo (1.2k fotos verificadas por nicho) entra junto da curadoria:
  // dois sites do mesmo nicho recebem imagens diferentes.
  const bank = pickCachedBankImages({ niche: nicheHint, seed: String(variant ?? nicheHint), limit: 24 });
  const fb = [...(pack?.fallbacks ?? []), ...(bank.niche ? bank.images.map((i) => i.url) : [])];
  // IMAGENS SEMPRE DO SISTEMA: sem pack/banco compatível, usa o acervo interno
  // completo — nenhum site é entregue sem imagens do sistema.
  if (fb.length === 0) {
    fb.push(...Object.values(NICHE_PACKS).flatMap((p) => p.fallbacks ?? []));
    if (fb.length === 0) return {};
  }
  let off = 0;
  if (variant != null) {
    const s = String(variant);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    off = Math.abs(h) % fb.length;
  }
  const at = (i: number) => fb[(off + i) % fb.length];
  return { hero: at(0), benefits: at(1) ?? at(0), features: at(2) ?? at(0) };
}


/**
 * Verifica via HEAD/GET leve se a URL responde com imagem válida.
 * Aceita URLs internas (/api/public/site-image) e externas.
 */
export async function isImageReachable(url: string): Promise<boolean> {
  if (!url || typeof url !== "string") return false;
  if (url.startsWith("/api/public/site-image")) return true; // já validada no upload
  try {
    const u = url.startsWith("http") ? url : `https:${url}`;
    const res = await fetch(u, {
      method: "GET",
      headers: { Range: "bytes=0-1024", "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok && res.status !== 206) return false;
    const ct = res.headers.get("content-type") ?? "";
    return ct.startsWith("image/");
  } catch {
    return false;
  }
}

/**
 * Garante hero + galeria 100% válidos. Substitui qualquer URL quebrada pelos
 * fallbacks curados. Nunca devolve string vazia.
 */
export async function ensureValidImages(
  hero: string,
  gallery: string[],
  wanted = 3,
): Promise<{ hero: string; gallery: string[] }> {
  const checks = await Promise.all(
    [hero, ...gallery].map(async (u) => ((await isImageReachable(u)) ? u : "")),
  );
  let [okHero, ...okGallery] = checks;
  let fbIdx = 0;
  if (!okHero) okHero = FALLBACK_IMAGES[fbIdx++ % FALLBACK_IMAGES.length];
  okGallery = okGallery.filter(Boolean);
  while (okGallery.length < wanted) {
    okGallery.push(FALLBACK_IMAGES[fbIdx++ % FALLBACK_IMAGES.length]);
  }
  return { hero: okHero, gallery: okGallery.slice(0, wanted) };
}

function extensionFor(contentType: string) {
  if (contentType.includes("png")) return "png";
  if (contentType.includes("webp")) return "webp";
  if (contentType.includes("gif")) return "gif";
  return "jpg";
}

function isUsableResult(image: SearchImage) {
  if (!image.imageUrl?.startsWith("http")) return false;
  const searchableText = `${image.title ?? ""} ${image.imageUrl}`.toLowerCase();
  if (/watermark|watermarked|sample-image/.test(searchableText)) return false;
  try {
    const host = new URL(image.imageUrl).hostname.toLowerCase();
    if (BLOCKED_HOSTS.some((blocked) => host.includes(blocked))) return false;
  } catch {
    return false;
  }
  // Relaxed thresholds — many great photos are tagged smaller than 1200x800.
  // Higher quality threshold — prioriza imagens grandes (≥1600x1000) para visual 4K.
  const w = image.imageWidth ?? 0;
  const h = image.imageHeight ?? 0;
  if (w && h && (w < 1200 || h < 800)) return false;
  return true;
}

function sourcePriority(image: SearchImage) {
  const value = `${image.imageUrl ?? ""} ${image.url ?? ""}`.toLowerCase();
  const preferredIndex = PREFERRED_HOSTS.findIndex((host) => value.includes(host));
  return preferredIndex < 0 ? 0 : PREFERRED_HOSTS.length - preferredIndex;
}

async function storeRemoteImage(
  imageUrl: string,
  ownerId: string,
  index: number,
  supabaseAdmin: SupabaseClient<Database>,
) {
  try {
    const response = await fetch(imageUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; NexoraSiteBuilder/1.0)" },
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) return null;
    const contentType = response.headers.get("content-type")?.split(";")[0] ?? "";
    if (!contentType.startsWith("image/")) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength < 8_000 || bytes.byteLength > 15_000_000) return null;

    const path = `${ownerId}/search-${Date.now()}-${index}.${extensionFor(contentType)}`;
    const { error } = await supabaseAdmin.storage
      .from("ai-site-images")
      .upload(path, bytes, { contentType, upsert: false });
    if (error) return null;
    return `/api/public/site-image?path=${encodeURIComponent(path)}`;
  } catch {
    return null;
  }
}

export async function searchAndStoreSiteImages(
  queries: string[],
  mood: string | undefined,
  ownerId: string,
  supabaseAdmin: SupabaseClient<Database>,
  wanted = 4,
) {
  const firecrawlKey = process.env.FIRECRAWL_API_KEY;
  const stored: string[] = [];

  // ── Detecta nicho a partir das queries originais e troca por queries curadas ──
  const niche = detectNicheFromQueries(queries, mood);
  const pack = niche ? NICHE_PACKS[niche] : null;
  // Embaralha queries e fallbacks por geração → dois sites do mesmo nicho recebem imagens distintas.
  const shuffle = <T,>(arr: T[]) => arr.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  const effectiveQueries = shuffle(pack ? pack.queries : queries);
  // Banco nativo por nicho: amplia radicalmente a variedade sem sair do segmento.
  const bank = await pickBankImages({
    niche: niche ?? undefined,
    prompt: queries.join(" "),
    seed: `${niche ?? "generic"}:${Math.random()}`,
    limit: 24,
  });
  const bankUrls = bank.niche ? bank.images.map((i) => i.url) : [];
  const fallbackPool = shuffle([...(pack ? pack.fallbacks : FALLBACK_IMAGES), ...bankUrls]);

  const uniqueQueries = [...new Set(effectiveQueries.map((q) => q.trim()).filter(Boolean))].slice(0, 4);

  // Quando um nicho curado é detectado, ignoramos Firecrawl e usamos SOMENTE
  // o pool curado do pack + banco nativo do nicho — impede vazamento cross-niche.
  const strictNiche = Boolean(pack) || bankUrls.length > 0;
  if (strictNiche) {
    return Array.from({ length: wanted }, (_, index) => fallbackPool[index % fallbackPool.length]);

  }
  if (firecrawlKey && uniqueQueries.length > 0 && !strictNiche) {
    const searches = await Promise.all(
      uniqueQueries.map(async (query) => {
        try {
          const response = await fetch("https://api.firecrawl.dev/v2/search", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${firecrawlKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              query: `${query} ultra high resolution 4k editorial photography cinematic lighting professional no text no watermark no logo`,
              limit: 12,
              sources: ["images"],
            }),
            signal: AbortSignal.timeout(10_000),
          });
          if (!response.ok) return [] as SearchImage[];
          const result = (await response.json()) as { data?: { images?: SearchImage[] } };
          return result.data?.images ?? [];
        } catch {
          return [] as SearchImage[];
        }
      }),
    );

    const candidates = searches
      .flat()
      .filter(isUsableResult)
      .filter((image) => isRelevantToNiche(image, niche))
      .filter(
        (image, index, all) =>
          all.findIndex((c) => c.imageUrl === image.imageUrl) === index,
      )
      .sort(
        (a, b) =>
          sourcePriority(b) - sourcePriority(a) ||
          (b.imageWidth ?? 0) * (b.imageHeight ?? 0) -
            (a.imageWidth ?? 0) * (a.imageHeight ?? 0),
      )
      .slice(0, wanted * 2);

    const downloads = await Promise.all(
      candidates.map((c, i) => storeRemoteImage(c.imageUrl!, ownerId, i, supabaseAdmin)),
    );
    for (const url of downloads) {
      if (url && stored.length < wanted) stored.push(url);
    }
  }

  // Fallback curado: usa o pool específico do nicho.
  if (stored.length < wanted) {
    const need = wanted - stored.length;
    const fallbacks = await Promise.all(
      fallbackPool.slice(0, need).map((src, i) =>
        storeRemoteImage(src, ownerId, stored.length + 100 + i, supabaseAdmin),
      ),
    );
    for (const url of fallbacks) {
      if (url && stored.length < wanted) stored.push(url);
    }
  }

  // Última linha de defesa: URLs públicas do pool do nicho.
  while (stored.length < wanted) {
    stored.push(fallbackPool[stored.length % fallbackPool.length]);
  }

  return stored;
}

