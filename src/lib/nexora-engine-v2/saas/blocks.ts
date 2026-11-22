/** Canal contínuo: lê a resposta da IA em blocos <<<NOME>>>…<<<END_NOME>>>; bloco cortado no fim é aproveitado. */
const TAGS = ["CSS", "FRAME", "DASH", "NAV", "HEAD", "KPI", "REC", "KCARD", "PLAN", "EHEAD", "EFORM", "EMPTY", "AUTH", "ICONS"] as const;
export type SaasBlocks = Record<Lowercase<(typeof TAGS)[number]>, string> & { icons: Record<string, string> } & Record<string, unknown>;

function parseIcons(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  const s = raw.trim();
  if (/^[[{]/.test(s)) {
    try {
      const j = JSON.parse(s);
      if (Array.isArray(j)) for (const x of j) { if (x?.view && x?.icon) out[String(x.view)] = String(x.icon); }
      else if (j && typeof j === "object") for (const [k, v] of Object.entries(j)) out[k] = String(v);
      return out;
    } catch { /* cai na leitura por linha */ }
  }
  for (const line of s.split("\n")) {
    const i = line.indexOf(":");
    if (i < 1) continue;
    const k = line.slice(0, i).trim().replace(/^["'\s-]+|["'\s]+$/g, "");
    const v = line.slice(i + 1).trim().replace(/^["'\s]+|["'\s,]+$/g, "");
    if (k && v) out[k] = v;
  }
  return out;
}

/** Nenhum bloco encontrado → null (visual nativo). */
export function parseSaasBlocks(text: string): SaasBlocks | null {
  const t = String(text ?? "").replace(/```[a-z]*\n?/gi, "");
  const out: Record<string, unknown> = {};
  let found = 0;
  for (const tag of TAGS) {
    const m = t.match(new RegExp(`<<<${tag}>>>\\s*([\\s\\S]*?)(?:<<<END_${tag}>>>|(?=<<<[A-Z_]+>>>)|$)`));
    const v = m?.[1]?.trim() ?? "";
    if (v) found++;
    out[tag.toLowerCase()] = v;
  }
  if (!found) return null;
  out["icons"] = parseIcons(String(out["icons"] ?? ""));
  return out as SaasBlocks;
}
