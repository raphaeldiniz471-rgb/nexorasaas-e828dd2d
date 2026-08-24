/**
 * NEXORA — MEDIA BANK RESOLVER.
 *
 * Resolve o nicho real do projeto para os nichos do banco nativo de imagens
 * (`media-bank.generated.server.ts`) e seleciona fotos coerentes, sem repetir
 * e sem imagens genéricas fora do segmento.
 */
import { MEDIA_BANK, type BankImage } from "./media-bank.generated.server";

export type { BankImage };

/** Palavras-chave → nicho do banco. Ordem importa (primeiro match vence). */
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


/** Nichos correlatos usados só para completar quando o nicho exato tem poucas fotos. */
const RELATED_NICHES: Record<string, string[]> = {
  psicologia: ["clinica", "consultoria", "fisioterapia"],
  fisioterapia: ["clinica", "academia", "spa"],
  contabilidade: ["financas", "consultoria", "advocacia"],
  odontologia: ["clinica", "estetica"],
  estetica: ["spa", "salao_beleza", "clinica"],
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
  casamento: ["eventos", "fotografia", "floricultura"],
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
  limpeza: ["jardinagem", "consultoria"],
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

const BY_NICHE = new Map<string, BankImage[]>();
for (const img of MEDIA_BANK) {
  const list = BY_NICHE.get(img.niche);
  if (list) list.push(img);
  else BY_NICHE.set(img.niche, [img]);
}

export const MEDIA_BANK_SIZE = MEDIA_BANK.length;
export const MEDIA_BANK_NICHE_COUNT = BY_NICHE.size;

/** Descobre o nicho do banco a partir do nicho declarado + prompt do usuário. */
export function resolveBankNiche(...hints: Array<string | undefined | null>): string | null {
  const text = hints.filter(Boolean).join(" ").toLowerCase();
  if (!text.trim()) return null;
  for (const [niche, rx] of NICHE_MATCHERS) if (rx.test(text)) return niche;
  const direct = text.replace(/\s+/g, "_");
  return BY_NICHE.has(direct) ? direct : null;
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

/**
 * Seleciona imagens do banco para um projeto.
 * Prioriza o nicho exato; completa com nichos correlatos apenas se faltar.
 */
export function pickBankImages(opts: {
  niche?: string | null;
  prompt?: string | null;
  seed?: string;
  limit?: number;
}): { niche: string | null; images: BankImage[] } {
  const limit = opts.limit ?? 40;
  const seed = opts.seed || opts.niche || "nexora";
  const resolved = resolveBankNiche(opts.niche, opts.prompt);

  const primary = resolved ? (BY_NICHE.get(resolved) ?? []) : [];
  const picked = seededShuffle(primary, seed).slice(0, limit);

  if (picked.length < limit) {
    // Completa primeiro com nichos correlatos (evita contaminação visual),
    // e só depois com o acervo geral.
    const related = resolved ? (RELATED_NICHES[resolved] ?? []) : [];
    const relatedPool = related.flatMap((n) => BY_NICHE.get(n) ?? []);
    const pools = [relatedPool, MEDIA_BANK.filter((i) => i.niche !== resolved)];
    for (const pool of pools) {
      for (const img of seededShuffle(pool, `${seed}:fill`)) {
        if (picked.length >= limit) break;
        if (!picked.includes(img)) picked.push(img);
      }
      if (picked.length >= limit) break;
    }
  }

  return { niche: resolved, images: picked };
}

