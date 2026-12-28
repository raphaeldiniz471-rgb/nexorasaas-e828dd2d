/**
 * SIMILARITY INDEX — substitui a comparação O(N²) de fingerprints criativos.
 *
 * Estratégia: MinHash + LSH por bandas. Cada fingerprint vira uma assinatura
 * de K hashes; candidatos a colisão são apenas os que compartilham uma banda.
 * O Jaccard exato só é calculado nesses pares (tipicamente O(N)).
 */

const MERSENNE = 2147483647;

function hashToken(t: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < t.length; i++) h = (Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0);
  return h % MERSENNE;
}

export type MinHashConfig = { hashes: number; bands: number };
export const DEFAULT_MINHASH: MinHashConfig = { hashes: 96, bands: 24 }; // 4 linhas/banda

export function minhash(tokens: string[], cfg: MinHashConfig = DEFAULT_MINHASH): Int32Array {
  const sig = new Int32Array(cfg.hashes).fill(MERSENNE);
  const uniq = new Set(tokens.map((t) => t.toLowerCase()));
  for (const t of uniq) {
    for (let i = 0; i < cfg.hashes; i++) {
      const h = hashToken(t, i * 2654435761);
      if (h < sig[i]) sig[i] = h;
    }
  }
  return sig;
}

export function jaccard(a: string[], b: string[]): number {
  const A = new Set(a.map((x) => x.toLowerCase()));
  const B = new Set(b.map((x) => x.toLowerCase()));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  const [small, large] = A.size <= B.size ? [A, B] : [B, A];
  for (const x of small) if (large.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

export type IndexedItem = { id: string; tokens: string[]; sig: Int32Array };

/**
 * Índice LSH incremental. `add` insere; `query` devolve apenas os vizinhos
 * candidatos (mesma banda), evitando varrer todo o corpus.
 */
export class SimilarityIndex {
  private readonly cfg: MinHashConfig;
  private readonly rows: number;
  private readonly buckets: Array<Map<string, string[]>>;
  private readonly items = new Map<string, IndexedItem>();

  constructor(cfg: MinHashConfig = DEFAULT_MINHASH) {
    this.cfg = cfg;
    this.rows = Math.max(1, Math.floor(cfg.hashes / cfg.bands));
    this.buckets = Array.from({ length: cfg.bands }, () => new Map<string, string[]>());
  }

  get size(): number {
    return this.items.size;
  }

  private bandKeys(sig: Int32Array): string[] {
    const keys: string[] = [];
    for (let b = 0; b < this.cfg.bands; b++) {
      let k = "";
      for (let r = 0; r < this.rows; r++) k += `${sig[b * this.rows + r]}.`;
      keys.push(k);
    }
    return keys;
  }

  add(id: string, tokens: string[]): IndexedItem {
    const sig = minhash(tokens, this.cfg);
    const item: IndexedItem = { id, tokens, sig };
    this.items.set(id, item);
    const keys = this.bandKeys(sig);
    for (let b = 0; b < keys.length; b++) {
      const bucket = this.buckets[b];
      const arr = bucket.get(keys[b]);
      if (arr) arr.push(id);
      else bucket.set(keys[b], [id]);
    }
    return item;
  }

  /** Vizinhos candidatos (sem falso-negativo relevante acima do limiar). */
  candidates(tokens: string[], excludeId?: string): Set<string> {
    const sig = minhash(tokens, this.cfg);
    const keys = this.bandKeys(sig);
    const out = new Set<string>();
    for (let b = 0; b < keys.length; b++) {
      const arr = this.buckets[b].get(keys[b]);
      if (!arr) continue;
      for (const id of arr) if (id !== excludeId) out.add(id);
    }
    return out;
  }

  /** Similaridade máxima real contra o corpus indexado. */
  query(tokens: string[], excludeId?: string): { max: number; closest: string | null; compared: number } {
    let max = 0;
    let closest: string | null = null;
    let compared = 0;
    for (const id of this.candidates(tokens, excludeId)) {
      const other = this.items.get(id);
      if (!other) continue;
      compared++;
      const s = jaccard(tokens, other.tokens);
      if (s > max) { max = s; closest = id; }
    }
    return { max, closest, compared };
  }
}
