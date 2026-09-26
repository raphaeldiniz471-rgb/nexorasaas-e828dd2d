/** Normalização de linguagem natural PT-BR para o Educational Intent Engine. */
const NUM: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  meia: 0.5, trinta: 30, quarenta: 40, quinze: 15, vinte: 20, noventa: 90, cem: 100,
};

export function stripAccents(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** minúsculas, sem acento, contrações/gírias expandidas, números por extenso → dígitos. */
export function normalize(input: string): string {
  let s = stripAccents(input.toLowerCase());
  s = s
    .replace(/\bpro\b/g, "para o").replace(/\bpra\b/g, "para a").replace(/\bpros\b/g, "para os")
    .replace(/\bto\b/g, "estou").replace(/\bta\b/g, "esta").replace(/\bvc\b/g, "voce").replace(/\bq\b/g, "que")
    .replace(/\bnao\s+tou\b/g, "nao estou").replace(/\bmt\b/g, "muito").replace(/\bpq\b/g, "porque")
    .replace(/\bmim\b/g, "me").replace(/\bmeio hora\b/g, "meia hora");
  s = s.replace(/\b(um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|quinze|vinte|trinta|quarenta|noventa|cem)\b(?=\s+(h\b|hora|horas|minuto|minutos|min\b|mes|meses|semana|semanas|dia|dias))/g, (w) => String(NUM[w]));
  s = s.replace(/\b(umas|uns|cerca de|tipo|mais ou menos|ate)\s+(um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)\b/g, (_m, a, w) => `${a} ${NUM[w]}`);
  s = s.replace(/\bmeia hora\b/g, "30 minutos");
  return s.replace(/[^\p{L}\p{N}\s/:.,?!-]/gu, " ").replace(/\s+/g, " ").trim();
}

export const tokens = (n: string) => n.split(/[^a-z0-9]+/).filter(Boolean);
