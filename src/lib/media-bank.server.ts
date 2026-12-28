/**
 * NEXORA — MEDIA BANK (PEXELS).
 *
 * O acervo nativo (Openverse) foi removido. As fotos dos projetos agora vêm
 * da API do Pexels, com queries curadas por nicho e cache em memória.
 */

import { NICHE_QUERIES } from "./media-bank-queries";
import { curatedImagesFor } from "./curated-niche-images";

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

/** Nichos correlatos usados só para completar quando faltam fotos. */
const RELATED_NICHES: Record<string, string[]> = {
  psicologia: ["clinica", "consultoria"],
  fisioterapia: ["clinica", "academia"],
  contabilidade: ["financas", "advocacia"],
  odontologia: ["clinica", "estetica"],
  estetica: ["spa", "salao_beleza"],
  salao_beleza: ["barbearia", "estetica"],
  // Barbearia não herda fotos de salão feminino (cadeira rosa, maquiagem).
  barbearia: [],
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

/**
 * OPENVERSE — fonte sem chave. Entra quando o Pexels falha (chave ausente,
 * inválida ou cota estourada), para que o site NUNCA fique sem fundo real.
 */
async function openverseSearch(query: string, niche: string, perPage = 40): Promise<BankImage[]> {
  try {
    const res = await fetch(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=${Math.min(perPage, 50)}&mature=false&aspect_ratio=wide&size=large`,
      { headers: { "User-Agent": "NexoraSiteEngine/1.0" } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      results?: Array<{ url?: string; title?: string; license?: string }>;
    };
    return (json.results ?? [])
      .filter((r) => Boolean(r.url) && /^https:\/\//.test(r.url!))
      .map(
        (r) =>
          ({
            url: r.url!,
            description: (r.title || query).trim(),
            category: niche,
            tags: query.split(/\s+/).filter(Boolean),
            niche,
          }) satisfies BankImage,
      );
  } catch {
    return [];
  }
}

/** Busca real com cadeia de provedores: Pexels primeiro, Openverse como reserva. */
async function providerSearch(query: string, niche: string, perPage = 40): Promise<BankImage[]> {
  const pexels = await pexelsSearch(query, niche, perPage);
  if (pexels.length > 0) return pexels;
  return openverseSearch(query, niche, perPage);
}

/**
 * Termos de busca em inglês para um ramo fora do catálogo. Fotografia é
 * indexada em inglês: "marmoraria" não encontra nada, "granite countertop
 * workshop" encontra. A tradução vem da IA nativa e fica em cache.
 */
const QUERY_CACHE = new Map<string, string[]>();

async function visualQueriesFor(term: string): Promise<string[]> {
  const key = term.toLowerCase().trim();
  if (!key) return [];
  const hit = QUERY_CACHE.get(key);
  if (hit) return hit;
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return [key];
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": apiKey,
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: "google/gemini-3.1-flash-lite",
        messages: [
          {
            role: "user",
            content: `Ramo de negócio em português: "${term}". Responda APENAS com 3 termos de busca de banco de fotos em inglês, separados por ";", que mostrem esse tipo de negócio, produto ou ambiente real. Sem explicação.`,
          },
        ],
      }),
    });
    if (!res.ok) return [key];
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const queries = (json.choices?.[0]?.message?.content ?? "")
      .split(/[;\n]/)
      .map((s) => s.replace(/^[\s\-–*\d.]+/, "").trim())
      .filter((s) => s.length > 2 && s.length < 60)
      .slice(0, 3);
    const out = queries.length > 0 ? queries : [key];
    QUERY_CACHE.set(key, out);
    return out;
  } catch {
    return [key];
  }
}

/** Fotos de um nicho: tabela nexora_media_bank primeiro, busca ao vivo como reserva. */
export async function loadNicheImages(niche: string): Promise<BankImage[]> {
  const cached = CACHE.get(niche);
  if (cached && Date.now() - cached.at < TTL_MS) return cached.images;

  const curated: BankImage[] = curatedImagesFor(niche).map((c) => ({
    url: c.url,
    description: c.description,
    category: niche,
    tags: c.tags,
    niche,
  }));

  try {

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("nexora_media_bank")
      .select("url, description, tags, niche")
      .eq("niche", niche)
      .limit(600);
    if (data && data.length > 0) {
      const stored: BankImage[] = data.map((r) => ({
        url: r.url,
        description: r.description ?? niche,
        category: niche,
        tags: (r.tags ?? []) as string[],
        niche,
      }));
      const merged = [...curated, ...stored.filter((s) => !curated.some((c) => c.url === s.url))];
      CACHE.set(niche, { at: Date.now(), images: merged });
      return merged;
    }
  } catch {
    // segue para a busca ao vivo
  }

  const queries = NICHE_QUERIES[niche] ?? [niche.replace(/_/g, " ")];
  const results = await Promise.all(queries.map((q) => providerSearch(q, niche)));
  const seen = new Set<string>();
  const images: BankImage[] = [...curated];
  for (const img of curated) seen.add(img.url);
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
  // RAMO FORA DO CATÁLOGO (marmoraria, serralheria...): busca ao vivo pelo termo
  // do próprio usuário em vez de devolver pool vazio.
  if (!resolved) {
    const q = (opts.niche ?? "").trim();
    if (!q) return { niche: null, images: [] };
    const key = `q:${q.toLowerCase()}`;
    const hit = CACHE.get(key);
    let images = hit && Date.now() - hit.at < TTL_MS ? hit.images : [];
    if (images.length === 0) {
      const queries = await visualQueriesFor(q);
      const seen = new Set<string>();
      for (const query of queries) {
        for (const img of await providerSearch(query, key, 20)) {
          if (seen.has(img.url)) continue;
          seen.add(img.url);
          images.push(img);
        }
        if (images.length >= 24) break;
      }
      if (images.length > 0) CACHE.set(key, { at: Date.now(), images });
    }
    images = images.slice();
    return { niche: q, images: seededShuffle(images, seed).slice(0, limit) };
  }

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
