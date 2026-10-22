/** Interpretador semântico de catálogo (puro). Normaliza prompts livres num contrato:
 *  quantidade, tipo de produto, faixa/teto de preço e tema claro. Só age quando o dono
 *  pede quantidade explícita e não listou os itens — o parser de listas continua prioritário. */
import type { AppItem } from "./apps";

export type CatalogIntent = { count: number; noun: string | null; min: number | null; max: number | null };

const NUM: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, "tr[eê]s": 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20 };
const BIG: Record<string, number> = { cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900, mil: 1000 };
const TENS: Record<string, number> = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** "duzentos e cinquenta" → 250; "200" / "1.299,90" → número. */
export function parseAmount(raw: string): number | null {
  const s = norm(raw).trim();
  const d = s.match(/\d[\d.,]*/)?.[0];
  if (d) { const v = Number(/\.\d{3}(?!\d)/.test(d) || d.includes(",") ? d.replace(/\./g, "").replace(",", ".") : d); return v > 0 ? v : null; }
  let t = 0; let hit = false;
  for (const w of s.split(/\s+e\s+|\s+/)) {
    if (w in BIG) { t = w === "mil" ? (t || 1) * 1000 : t + BIG[w]; hit = true; }
    else if (w in TENS) { t += TENS[w]; hit = true; }
    else { const k = Object.keys(NUM).find((r) => new RegExp(`^${r}$`).test(w)); if (k) { t += NUM[k]; hit = true; } }
  }
  return hit && t > 0 ? t : null;
}

const W = String.raw`(?:\d[\d.,]*|(?:cem|cento|duzentos|trezentos|quatrocentos|quinhentos|seiscentos|setecentos|oitocentos|novecentos|mil|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|um|dois|tres|quatro|cinco|seis|sete|oito|nove|dez)(?:\s+e\s+(?:vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|um|dois|tres|quatro|cinco|seis|sete|oito|nove|dez))*)`;
const CUR = String.raw`(?:\s*(?:reais|real|conto|pila))?`;
const STOP = /^(reais|real|produtos?|itens?|modelos?|pecas?|op[cç]oes|unidades|vezes|anos?|dias?|meses|horas?|cores?|categorias?|x)$/;

export function parseCatalogIntent(prompt: string): CatalogIntent | null {
  const p = norm(prompt);
  const cnt = p.match(new RegExp(String.raw`\b(\d{1,2}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte)\s+(?:(?:modelos?|tipos?|pecas?|opcoes|unidades|produtos?|itens?)\s+(?:de\s+)?)?([a-z][a-z-]{2,20})`, "g"));
  let count = 0; let noun: string | null = null;
  for (const m of cnt ?? []) {
    const [, n, w] = m.match(/^(\S+)\s+(?:(?:modelos?|tipos?|pecas?|opcoes|unidades|produtos?|itens?)\s+(?:de\s+)?)?(\S+)$/) ?? [];
    const k = parseAmount(n ?? ""); if (!k || k > 30 || !w) continue;
    if (/^(reais|real|x|vezes|anos?|dias?|meses|horas?|cores?|lojas?|sites?|e-?commerces?|ecommerces?|sistemas?|marcas?|vitrines?|apps?|aplicativos?|plataformas?|empresas?|identidades?|catalogos?|pagina|paginas|landing|saas)$/.test(w)) continue;
    count = k; noun = STOP.test(w) ? null : w; break;
  }
  if (!count) { const g = p.match(/\b(\d{1,2})\s+(?:produtos?|itens?|modelos?|pecas?)\b/); if (g) count = +g[1]; }
  let min: number | null = null; let max: number | null = null;
  const range = p.match(new RegExp(String.raw`(?:faixa\s+de|entre|de)\s*(?:r\$\s*)?(${W})${CUR}\s*(?:a|ate|e|-)\s*(?:r\$\s*)?(${W})${CUR}`));
  if (range) { min = parseAmount(range[1]); max = parseAmount(range[2]); }
  if (!max) { const cap = p.match(new RegExp(String.raw`(?:ate|no\s+maximo|maximo\s+de|max\.?|menos\s+de|abaixo\s+de|nao\s+passa(?:r)?\s+de)\s*(?:r\$\s*)?(${W})${CUR}`)); if (cap) max = parseAmount(cap[1]); }
  if (!max) { const at = p.match(new RegExp(String.raw`(?:no\s+preco\s+de|preco\s+de|faixa\s+d[eo]s?|por\s+volta\s+de|cerca\s+de|custando)\s*(?:r\$\s*)?(${W})${CUR}`)); if (at) max = parseAmount(at[1]); }
  if (max && max < 5) max = null; // "até 2 dias" etc.
  if (min && max && min > max) [min, max] = [max, min];
  if (!count) return null;
  return { count: Math.min(count, 30), noun, min, max };
}

const MODELS: Array<[RegExp, string[]]> = [
  [/^ternos?$/, ["Terno Slim Azul-Marinho", "Terno Clássico Preto", "Terno Cinza Chumbo", "Terno Risca de Giz", "Terno Bege Linho", "Terno Grafite Moderno", "Terno Azul Royal", "Terno Marrom Café"]],
  [/^(tenis|calcados?|sapatos?)$/, ["Tênis Street Runner", "Tênis Urban Classic", "Tênis Court Branco", "Tênis Runner Preto", "Tênis Retrô Bege", "Tênis Chunky", "Tênis Slip-On", "Tênis Cano Alto"]],
  [/^(camisas?|camisetas?)$/, ["Camiseta Básica Preta", "Camiseta Oversized Branca", "Camisa Social Slim", "Camisa Linho Areia", "Camiseta Estampada", "Polo Clássica", "Camisa Xadrez", "Camiseta Dry Fit"]],
  [/^(roupas?|pecas?)$/, ["Jaqueta Corta-Vento", "Moletom Essencial", "Calça Cargo", "Camiseta Oversized", "Bermuda Moletom", "Casaco Puffer", "Calça Jeans Reta", "Camisa Linho"]],
  [/^(vestidos?)$/, ["Vestido Midi Floral", "Vestido Longo Preto", "Vestido Tubinho", "Vestido Envelope", "Vestido Chemise", "Vestido Linho", "Vestido Plissado", "Vestido Ombro a Ombro"]],
  [/^(perfumes?|fragrancias?)$/, ["Perfume Âmbar Noir", "Perfume Floral Blanc", "Perfume Cítrico Fresh", "Perfume Amadeirado", "Perfume Oriental", "Perfume Aqua", "Perfume Baunilha", "Perfume Couro"]],
  [/^(bolsas?)$/, ["Bolsa Tote Couro", "Bolsa Transversal", "Bolsa Baguete", "Mochila Urbana", "Bolsa Saco", "Clutch Festa", "Bolsa Shopper", "Pochete"]],
  [/^(relogios?)$/, ["Relógio Clássico Aço", "Relógio Esportivo", "Relógio Minimalista", "Relógio Cronógrafo", "Relógio Couro Marrom", "Relógio Dourado", "Relógio Digital", "Relógio Skeleton"]],
];
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sing = (s: string) => s.replace(/oes$/, "ao").replace(/(ns)$/, "m").replace(/s$/, "");

/** Monta os itens pedidos por quantidade, com preços dentro da faixa/teto (sempre ≤ máximo). */
export function synthesizeCatalog(it: CatalogIntent): AppItem[] {
  const list = it.noun ? MODELS.find(([re]) => re.test(it.noun!))?.[1] : undefined;
  const base = it.noun ? title(sing(it.noun)) : "Produto";
  const max = it.max ?? null; const min = it.min ?? (max ? Math.max(1, Math.round(max * 0.7)) : null);
  // Sem lista real do nicho: nenhum nome genérico ("X Modelo 1") é inventado — o chat pede os produtos.
  if (!list) return [];
  void base;
  return Array.from({ length: it.count }, (_, i) => {
    const name = list[i] ?? `${list[i % list.length]} ${Math.floor(i / list.length) + 1}`;
    let price: string | null = null;
    if (max) {
      const step = it.count > 1 ? (max - (min ?? max)) / (it.count - 1) : 0;
      let v = Math.floor(max - step * i) - 0.1; if (v < (min ?? 0)) v = min ?? v; if (v > max) v = max;
      if (v <= 0) v = max;
      price = `R$ ${v.toFixed(2).replace(".", ",")}`;
    }
    return { name, price, description: null };
  });
}

/** Itens válidos: descarta textos de pergunta/instrução que vazaram como produto. */
export const isPlausibleItem = (name: string) => !!name && name.length <= 80 && !/\?|\b(quais|qual|informe|voc[eê]|oferece|responda|escreva)\b/i.test(name);

/** Tema claro quando o dono pede branco/claro como cor da loja (não só do botão). */
export function wantsLightTheme(prompt = ""): boolean {
  const p = norm(prompt);
  if (/\b(tema|fundo|visual|layout)\s+(claro|branco)\b|\bclean\b/.test(p)) return true;
  if (/\b(tema|fundo|visual)\s+(escuro|preto|dark)\b/.test(p)) return false;
  return /\bcor(?:es)?\s+(?:da\s+loja\s+|do\s+site\s+)?(?:devem\s+ser\s+|sao\s+|serao\s+|em\s+|:)?\s*(?:o\s+)?branc[oa]\b/.test(p) || /\bloja\s+(?:toda\s+)?branc[oa]\b/.test(p) || /\bbranc[oa]\s+(?:e|com)\s+(?:laranja|azul|verde|vermelho|rosa|roxo|amarelo|dourado|preto)\b[^.\n]{0,20}(?:cores?|tema|loja|identidade)?/.test(p) && /\bcor(es)?\b|\btema\b|\bidentidade\b/.test(p);
}
