/**
 * NEXORA — MEDIA BANK (PEXELS).
 *
 * O acervo nativo (Openverse) foi removido. As fotos dos projetos agora vêm
 * da API do Pexels, com queries curadas por nicho e cache em memória.
 */

export type BankImage = {
  url: string;
  description: string;
  category: string;
  tags: string[];
  niche: string;
};

/** Palavras-chave → nicho. Ordem importa (primeiro match vence). */
const NICHE_MATCHERS: Array<[string, RegExp]> = [
  ["barbearia", /\b(barbearia|barbeiro|barber)/i],
  ["salao_beleza", /\b(sal[ãa]o de beleza|cabeleireir|hair|manicure|penteado|beleza)/i],
  ["odontologia", /\b(odonto|dentista|dental|dente|ortodont|implante)/i],
  ["estetica", /\b(est[ée]tica|harmoniza[çc][ãa]o|botox|skincare|depila[çc][ãa]o)/i],
  ["clinica", /\b(cl[íi]nica|m[ée]dic|consult[óo]rio|sa[úu]de|hospital|exame)/i],
  ["academia", /\b(academia|gym|fitness|muscula[çc][ãa]o|crossfit|personal)/i],
  ["yoga", /\b(yoga|pilates|medita[çc][ãa]o)/i],
  ["pizzaria", /\b(pizzaria|pizza)/i],
  ["hamburgueria", /\b(hamburgueria|burger|lanchonete)/i],
  ["cafeteria", /\b(cafeteria|caf[ée]|coffee|barista)/i],
  ["padaria", /\b(padaria|panificadora|confeitaria|bakery|doceria)/i],
  ["restaurante", /\b(restaurante|gastronom|bistr[ôo]|chef|culin[áa]ria|delivery de comida)/i],
  ["veterinaria", /\b(veterin[áa]ri)/i],
  ["petshop", /\b(pet ?shop|pet|banho e tosa|animais)\b/i],
  ["imobiliaria", /\b(imobili[áa]ri|corretor|im[óo]vel|im[óo]veis|aluguel de casa)/i],
  ["arquitetura", /\b(arquitet|design de interiores|interiores)/i],
  ["construcao", /\b(constru[çc][ãa]o|obra|reforma|engenharia civil|empreiteir)/i],
  ["advocacia", /\b(advocacia|advogad|jur[íi]dic|escrit[óo]rio de direito)/i],
  ["contabilidade", /\b(cont[áa]bil|contabilidade|contador|imposto|fiscal)/i],
  ["rh", /\b(rh|recursos humanos|recrutamento|vagas|talentos)\b/i],
  ["financas", /\b(finan[çc]|banco|investimento|cr[ée]dito|fintech|empr[ée]stimo)/i],
  ["marketing", /\b(marketing|ag[êe]ncia|social media|tr[áa]fego pago|publicidade)/i],
  ["consultoria", /\b(consultoria|mentoria|coach|assessoria empresarial)/i],
  ["ecommerce", /\b(e-?commerce|loja virtual|marketplace|dropship)/i],
  ["moda", /\b(moda|boutique|roupas|vestu[áa]rio|brech[óo])\b/i],
  ["joalheria", /\b(joalheria|joias|semij[óo]ias|rel[óo]gios)/i],
  ["fotografia", /\b(fotograf|est[úu]dio fotogr[áa]fico)/i],
  ["casamento", /\b(casamento|noiva|noivo|wedding|cerimonial)/i],
  ["eventos", /\b(eventos|festa|bufê|buffet|formatura|congresso)/i],
  ["hotel", /\b(hotel|pousada|hostel|resort|hospedagem)/i],
  ["turismo", /\b(turismo|viagem|ag[êe]ncia de viagens|passeio|excurs)/i],
  ["idiomas", /\b(idiomas|ingl[êe]s|espanhol|escola de l[íi]nguas)/i],
  ["curso", /\b(curso|treinamento|ead|infoproduto|workshop)/i],
  ["escola", /\b(escola|col[ée]gio|creche|educa[çc][ãa]o|professor)/i],
  ["psicologia", /\b(psic[óo]log|psicologia|terapia|psicanal)/i],
  ["nutricao", /\b(nutri[çc]|nutricionista|dieta|emagrecimento)/i],
  ["fisioterapia", /\b(fisioterap|reabilita[çc][ãa]o|quiropraxia|rpg)/i],
  ["oficina", /\b(oficina|mec[âa]nic|funilaria|auto center|borracharia)/i],
  ["autoescola", /\b(autoescola|cnh|aulas de dire[çc][ãa]o)/i],
  ["logistica", /\b(log[íi]stica|transportadora|frete|entregas|armaz[ée]m)/i],
  ["limpeza", /\b(limpeza|diarista|higieniza[çc][ãa]o|conserva[çc][ãa]o)/i],
  ["jardinagem", /\b(jardin|paisagismo|grama|poda)/i],
  ["seguranca", /\b(seguran[çc]a|c[âa]mera|monitoramento|alarme|vigil[âa]ncia)/i],
  ["igreja", /\b(igreja|minist[ée]rio|par[óo]quia|c[ée]lula|gospel)/i],
  ["musica", /\b(m[úu]sica|banda|est[úu]dio musical|dj|aulas de viol[ãa]o)/i],
  ["tatuagem", /\b(tatuagem|tattoo|piercing)/i],
  ["spa", /\b(spa|massagem|massoterapia|sauna|relaxamento)\b/i],
  ["floricultura", /\b(floricultura|flores|floric|buqu[êe])/i],
  ["tecnologia", /\b(tecnologia|hardware|rob[óo]|iot|assist[êe]ncia t[ée]cnica|drone)/i],
  ["saas", /\b(saas|software|plataforma|sistema|app|dashboard|startup|tech)\b/i],
];

/** Queries em inglês por nicho (Pexels responde muito melhor em inglês). */
const NICHE_QUERIES: Record<string, string[]> = {
  barbearia: ["barber shop", "barber cutting hair", "mens haircut"],
  salao_beleza: ["hair salon", "hairdresser styling", "manicure salon"],
  odontologia: ["dentist office", "dental clinic", "dental care"],
  estetica: ["aesthetic clinic", "skincare treatment", "facial treatment"],
  clinica: ["medical clinic", "doctor patient", "modern hospital"],
  academia: ["gym workout", "fitness training", "weight training"],
  yoga: ["yoga class", "pilates studio", "meditation"],
  pizzaria: ["pizza restaurant", "wood fired pizza", "pizza chef"],
  hamburgueria: ["burger restaurant", "gourmet burger", "burger kitchen"],
  cafeteria: ["coffee shop", "barista latte art", "cafe interior"],
  padaria: ["bakery bread", "pastry shop", "artisan bakery"],
  restaurante: ["restaurant interior", "fine dining", "chef plating"],
  veterinaria: ["veterinary clinic", "vet examining dog", "animal hospital"],
  petshop: ["pet shop", "dog grooming", "pet care"],
  imobiliaria: ["real estate agent", "modern house exterior", "apartment interior"],
  arquitetura: ["architecture studio", "interior design", "architect blueprint"],
  construcao: ["construction site", "civil engineering", "building renovation"],
  advocacia: ["law office", "lawyer desk", "justice scales"],
  contabilidade: ["accounting office", "financial documents", "accountant working"],
  rh: ["job interview", "human resources team", "office meeting"],
  financas: ["finance charts", "banking business", "investment analysis"],
  marketing: ["marketing team", "creative agency", "social media work"],
  consultoria: ["business consulting", "business meeting", "mentoring session"],
  ecommerce: ["online shopping", "ecommerce packaging", "product photography"],
  moda: ["fashion boutique", "clothing store", "fashion model studio"],
  joalheria: ["jewelry store", "luxury jewelry", "diamond ring"],
  fotografia: ["photography studio", "photographer camera", "photo shoot"],
  casamento: ["wedding ceremony", "bride and groom", "wedding decoration"],
  eventos: ["event party", "conference event", "catering buffet"],
  hotel: ["hotel room", "hotel lobby", "resort pool"],
  turismo: ["travel destination", "tourist traveling", "vacation landscape"],
  idiomas: ["language class", "students learning english", "language school"],
  curso: ["online course", "workshop training", "student studying laptop"],
  escola: ["school classroom", "children learning", "teacher students"],
  psicologia: ["therapy session", "psychologist office", "counseling"],
  nutricao: ["nutritionist", "healthy food plate", "diet planning"],
  fisioterapia: ["physical therapy", "rehabilitation exercise", "physiotherapist"],
  oficina: ["car repair shop", "mechanic working", "auto service"],
  autoescola: ["driving school", "driving lesson", "car steering wheel"],
  logistica: ["logistics warehouse", "delivery truck", "shipping containers"],
  limpeza: ["cleaning service", "house cleaning", "professional cleaner"],
  jardinagem: ["gardening service", "landscaping garden", "gardener working"],
  seguranca: ["security camera", "security system", "security guard"],
  igreja: ["church interior", "worship service", "church community"],
  musica: ["music studio", "live band", "guitar player"],
  tatuagem: ["tattoo studio", "tattoo artist", "tattoo design"],
  spa: ["spa massage", "spa treatment", "wellness spa"],
  floricultura: ["flower shop", "florist bouquet", "fresh flowers"],
  tecnologia: ["technology hardware", "robotics lab", "tech workspace"],
  saas: ["software team", "startup office", "dashboard laptop"],
};

/** Nichos correlatos usados só para completar quando faltam fotos. */
const RELATED_NICHES: Record<string, string[]> = {
  psicologia: ["clinica", "consultoria"],
  fisioterapia: ["clinica", "academia"],
  contabilidade: ["financas", "advocacia"],
  odontologia: ["clinica", "estetica"],
  estetica: ["spa", "salao_beleza"],
  salao_beleza: ["barbearia", "estetica"],
  barbearia: ["salao_beleza"],
  spa: ["estetica", "yoga"],
  hamburgueria: ["restaurante", "pizzaria"],
  pizzaria: ["restaurante", "padaria"],
  cafeteria: ["padaria", "restaurante"],
  padaria: ["cafeteria", "restaurante"],
  petshop: ["veterinaria"],
  veterinaria: ["petshop", "clinica"],
  imobiliaria: ["arquitetura", "construcao"],
  arquitetura: ["imobiliaria", "construcao"],
  construcao: ["arquitetura", "imobiliaria"],
  advocacia: ["consultoria", "contabilidade"],
  rh: ["consultoria", "curso"],
  marketing: ["consultoria", "saas"],
  saas: ["tecnologia", "marketing"],
  tecnologia: ["saas"],
  ecommerce: ["logistica", "moda"],
  moda: ["ecommerce", "joalheria"],
  joalheria: ["moda"],
  casamento: ["eventos", "fotografia"],
  eventos: ["casamento", "musica"],
  turismo: ["hotel"],
  hotel: ["turismo", "restaurante"],
  escola: ["curso", "idiomas"],
  curso: ["escola", "consultoria"],
  idiomas: ["curso", "escola"],
  nutricao: ["academia", "clinica"],
  academia: ["yoga", "fisioterapia"],
  yoga: ["academia", "spa"],
  oficina: ["autoescola", "logistica"],
  autoescola: ["oficina"],
  logistica: ["ecommerce"],
  limpeza: ["jardinagem"],
  jardinagem: ["floricultura", "construcao"],
  floricultura: ["jardinagem", "casamento"],
  seguranca: ["tecnologia"],
  financas: ["contabilidade", "consultoria"],
  clinica: ["odontologia", "fisioterapia"],
  igreja: ["eventos"],
  musica: ["eventos"],
  tatuagem: ["barbearia", "estetica"],
  fotografia: ["casamento", "eventos"],
  consultoria: ["marketing", "rh"],
  restaurante: ["cafeteria", "pizzaria"],
};

export const MEDIA_BANK_NICHE_COUNT = Object.keys(NICHE_QUERIES).length;

/** Cache em memória por nicho (TTL 6h) — evita estourar a cota do Pexels. */
const CACHE = new Map<string, { at: number; images: BankImage[] }>();
const TTL_MS = 6 * 60 * 60 * 1000;

/** Descobre o nicho a partir do nicho declarado + prompt do usuário. */
export function resolveBankNiche(...hints: Array<string | undefined | null>): string | null {
  const text = hints.filter(Boolean).join(" ").toLowerCase();
  if (!text.trim()) return null;
  for (const [niche, rx] of NICHE_MATCHERS) if (rx.test(text)) return niche;
  const direct = text.replace(/\s+/g, "_");
  return NICHE_QUERIES[direct] ? direct : null;
}

/** Embaralhamento determinístico por projeto (mesmo projeto = mesma galeria). */
function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    const j = Math.abs(h) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function pexelsSearch(query: string, niche: string, perPage = 40): Promise<BankImage[]> {
  const key = process.env["PEXELS_API_KEY"];
  if (!key) return [];
  try {
    const res = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${perPage}&orientation=landscape&size=large`,
      { headers: { Authorization: key } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      photos?: Array<{ alt?: string; src?: { landscape?: string; large2x?: string; large?: string } }>;
    };
    return (json.photos ?? [])
      .map((p) => {
        const url = p.src?.large2x || p.src?.landscape || p.src?.large;
        if (!url) return null;
        const description = (p.alt || query).trim();
        return {
          url,
          description,
          category: niche,
          tags: query.split(/\s+/).filter(Boolean),
          niche,
        } satisfies BankImage;
      })
      .filter((v): v is BankImage => Boolean(v));
  } catch {
    return [];
  }
}

/** Fotos de um nicho (com cache). */
export async function loadNicheImages(niche: string): Promise<BankImage[]> {
  const cached = CACHE.get(niche);
  if (cached && Date.now() - cached.at < TTL_MS) return cached.images;

  const queries = NICHE_QUERIES[niche] ?? [niche.replace(/_/g, " ")];
  const results = await Promise.all(queries.map((q) => pexelsSearch(q, niche)));
  const seen = new Set<string>();
  const images: BankImage[] = [];
  for (const list of results) {
    for (const img of list) {
      if (seen.has(img.url)) continue;
      seen.add(img.url);
      images.push(img);
    }
  }
  if (images.length > 0) CACHE.set(niche, { at: Date.now(), images });
  return images;
}

/**
 * Seleciona imagens do Pexels para um projeto.
 * Prioriza o nicho exato; completa com nichos correlatos apenas se faltar.
 */
export async function pickBankImages(opts: {
  niche?: string | null;
  prompt?: string | null;
  seed?: string;
  limit?: number;
}): Promise<{ niche: string | null; images: BankImage[] }> {
  const limit = opts.limit ?? 40;
  const seed = opts.seed || opts.niche || "nexora";
  const resolved = resolveBankNiche(opts.niche, opts.prompt);
  if (!resolved) return { niche: null, images: [] };

  const primary = await loadNicheImages(resolved);
  const picked = seededShuffle(primary, seed).slice(0, limit);

  if (picked.length < limit) {
    for (const rel of RELATED_NICHES[resolved] ?? []) {
      const pool = await loadNicheImages(rel);
      for (const img of seededShuffle(pool, `${seed}:fill`)) {
        if (picked.length >= limit) break;
        if (!picked.some((p) => p.url === img.url)) picked.push(img);
      }
      if (picked.length >= limit) break;
    }
  }

  return { niche: resolved, images: picked };
}

/**
 * Versão síncrona: usa apenas o que já está em cache (sem chamada de rede).
 * Serve para composição de UI, que roda em contexto síncrono.
 */
export function pickCachedBankImages(opts: {
  niche?: string | null;
  prompt?: string | null;
  seed?: string;
  limit?: number;
}): { niche: string | null; images: BankImage[] } {
  const resolved = resolveBankNiche(opts.niche, opts.prompt);
  if (!resolved) return { niche: null, images: [] };
  const cached = CACHE.get(resolved);
  if (!cached) {
    void loadNicheImages(resolved); // aquece o cache para a próxima geração
    return { niche: resolved, images: [] };
  }
  return {
    niche: resolved,
    images: seededShuffle(cached.images, opts.seed || resolved).slice(0, opts.limit ?? 40),
  };
}
