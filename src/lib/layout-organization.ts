/**
 * NEXORA — LAYOUT ORGANIZATION INTELLIGENCE (V40)
 *
 * Camada determinística de ORGANIZAÇÃO visual. Não decide estética (isso é dos
 * ProjectDesignTokens): decide GEOMETRIA — quantas colunas cada grade recebe,
 * como evitar "órfãos" de grid e quantas imagens uma página suporta sem virar
 * um mural. Cinco é o teto absoluto por site, nunca uma meta de preenchimento.
 *
 * Motivo: prompts longos geram muitas seções e muitas imagens. Sem organização,
 * o resultado fica ragged (cards de larguras diferentes, última linha com um
 * card solto) e com excesso de mídia.
 */

/** Colunas equilibradas: evita linha final com um único item órfão. */
export function balancedColumns(count: number, max = 3): number {
  const n = Math.max(0, Math.floor(count));
  if (n <= 1) return 1;
  if (n === 2) return 2;
  const upper = Math.min(Math.max(2, max), 4);
  let best = 2;
  let bestScore = -1;
  for (let c = 2; c <= upper; c++) {
    if (c > n) break;
    const rest = n % c;
    // divisor exato é sempre o melhor; senão, o maior resto (menos órfãos).
    const score = rest === 0 ? 100 + c : rest;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

/**
 * Orçamento de imagens da página. Páginas longas não recebem uma imagem por
 * seção: a densidade de mídia é limitada para preservar respiro editorial.
 */
export function planImageBudget(sectionCount: number, availableImages: number): number {
  if (availableImages <= 0) return 0;
  // Densidade editorial: no máximo ~1 imagem a cada 3 seções, teto absoluto de 5.
  const target = Math.ceil(Math.max(1, sectionCount) / 3);
  return Math.max(1, Math.min(availableImages, Math.min(target, 5)));
}

/** Controlador de mídia por render — determinístico e sem estado global. */
export class LayoutOrganizer {
  readonly budget: number;
  private used = 0;

  constructor(sectionCount: number, availableImages: number) {
    this.budget = planImageBudget(sectionCount, availableImages);
  }

  /** Reserva um slot de imagem. Retorna false quando o orçamento acabou. */
  takeImage(): boolean {
    if (this.used >= this.budget) return false;
    this.used += 1;
    return true;
  }

  get usedImages(): number {
    return this.used;
  }
}

/**
 * Quantidade ideal de imagens numa galeria: sempre um número que fecha linhas
 * completas (2, 3 ou 4) — nunca uma grade com item solto.
 */
export function galleryCount(available: number, remainingBudget: number): number {
  const usable = Math.min(available, Math.max(remainingBudget, 0));
  if (usable <= 0) return 0;
  if (usable >= 4) return 4;
  if (usable >= 3) return 3;
  return 2 <= usable ? 2 : 1;
}
