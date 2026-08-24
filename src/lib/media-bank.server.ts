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
  ["barbearia", /\b(barbearia|barbeiro|barber)\b/i],
  ["salao_beleza", /\b(sal[ãa]o de beleza|cabeleireir|hair|manicure|penteado|beleza)\b/i],
  ["odontologia", /\b(odonto|dentista|dental|dente|ortodont|implante)\b/i],
  ["estetica", /\b(est[ée]tica|harmoniza[çc][ãa]o|botox|skincare|depila[çc][ãa]o)\b/i],
  ["clinica", /\b(cl[íi]nica|m[ée]dic|consult[óo]rio|sa[úu]de|hospital|exame)\b/i],
  ["academia", /\b(academia|gym|fitness|muscula[çc][ãa]o|crossfit|personal)\b/i],
  ["yoga", /\b(yoga|pilates|medita[çc][ãa]o)\b/i],
  ["pizzaria", /\b(pizzaria|pizza)\b/i],
  ["hamburgueria", /\b(hamburgueria|burger|lanchonete)\b/i],
  ["cafeteria", /\b(cafeteria|caf[ée]|coffee|barista)\b/i],
  ["padaria", /\b(padaria|panificadora|confeitaria|bakery|doceria)\b/i],
  ["restaurante", /\b(restaurante|gastronom|bistr[ôo]|chef|culin[áa]ria|delivery de comida)\b/i],
  ["veterinaria", /\b(veterin[áa]ri)\b/i],
  ["petshop", /\b(pet ?shop|pet|banho e tosa|animais)\b/i],
  ["imobiliaria", /\b(imobili[áa]ri|corretor|im[óo]vel|im[óo]veis|aluguel de casa)\b/i],
  ["arquitetura", /\b(arquitet|design de interiores|interiores)\b/i],
  ["construcao", /\b(constru[çc][ãa]o|obra|reforma|engenharia civil|empreiteir)\b/i],
  ["advocacia", /\b(advocacia|advogad|jur[íi]dic|escrit[óo]rio de direito)\b/i],
  ["contabilidade", /\b(cont[áa]bil|contabilidade|contador|imposto|fiscal)\b/i],
  ["rh", /\b(rh|recursos humanos|recrutamento|vagas|talentos)\b/i],
  ["financas", /\b(finan[çc]|banco|investimento|cr[ée]dito|fintech|empr[ée]stimo)\b/i],
  ["marketing", /\b(marketing|ag[êe]ncia|social media|tr[áa]fego pago|publicidade)\b/i],
  ["consultoria", /\b(consultoria|mentoria|coach|assessoria empresarial)\b/i],
  ["ecommerce", /\b(e-?commerce|loja virtual|marketplace|dropship)\b/i],
  ["moda", /\b(moda|boutique|roupas|vestu[áa]rio|brech[óo])\b/i],
  ["joalheria", /\b(joalheria|joias|semij[óo]ias|rel[óo]gios)\b/i],
  ["fotografia", /\b(fotograf|est[úu]dio fotogr[áa]fico)\b/i],
  ["casamento", /\b(casamento|noiva|noivo|wedding|cerimonial)\b/i],
  ["eventos", /\b(eventos|festa|bufê|buffet|formatura|congresso)\b/i],
  ["hotel", /\b(hotel|pousada|hostel|resort|hospedagem)\b/i],
  ["turismo", /\b(turismo|viagem|ag[êe]ncia de viagens|passeio|excurs)\b/i],
  ["idiomas", /\b(idiomas|ingl[êe]s|espanhol|escola de l[íi]nguas)\b/i],
  ["curso", /\b(curso|treinamento|ead|infoproduto|workshop)\b/i],
  ["escola", /\b(escola|col[ée]gio|creche|educa[çc][ãa]o|professor)\b/i],
  ["psicologia", /\b(psic[óo]log|psicologia|terapia|psicanal)\b/i],
  ["nutricao", /\b(nutri[çc]|nutricionista|dieta|emagrecimento)\b/i],
  ["fisioterapia", /\b(fisioterap|reabilita[çc][ãa]o|quiropraxia|rpg)\b/i],
  ["oficina", /\b(oficina|mec[âa]nic|funilaria|auto center|borracharia)\b/i],
  ["autoescola", /\b(autoescola|cnh|aulas de dire[çc][ãa]o)\b/i],
  ["logistica", /\b(log[íi]stica|transportadora|frete|entregas|armaz[ée]m)\b/i],
  ["limpeza", /\b(limpeza|diarista|higieniza[çc][ãa]o|conserva[çc][ãa]o)\b/i],
  ["jardinagem", /\b(jardin|paisagismo|grama|poda)\b/i],
  ["seguranca", /\b(seguran[çc]a|c[âa]mera|monitoramento|alarme|vigil[âa]ncia)\b/i],
  ["igreja", /\b(igreja|minist[ée]rio|par[óo]quia|c[ée]lula|gospel)\b/i],
  ["musica", /\b(m[úu]sica|banda|est[úu]dio musical|dj|aulas de viol[ãa]o)\b/i],
  ["tatuagem", /\b(tatuagem|tattoo|piercing)\b/i],
  ["spa", /\b(spa|massagem|massoterapia|sauna|relaxamento)\b/i],
  ["floricultura", /\b(floricultura|flores|floric|buqu[êe])\b/i],
  ["tecnologia", /\b(tecnologia|hardware|rob[óo]|iot|assist[êe]ncia t[ée]cnica|drone)\b/i],
  ["saas", /\b(saas|software|plataforma|sistema|app|dashboard|startup|tech)\b/i],
];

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
    const rest = seededShuffle(
      MEDIA_BANK.filter((i) => i.niche !== resolved),
      seed + ":fill",
    );
    for (const img of rest) {
      if (picked.length >= limit) break;
      picked.push(img);
    }
  }

  return { niche: resolved, images: picked };
}
