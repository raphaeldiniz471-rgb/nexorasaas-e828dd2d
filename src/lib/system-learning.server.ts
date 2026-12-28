/**
 * SYSTEM LEARNING — memória coletiva de padrões que dão certo/errado.
 * Cada projeto gerado com sucesso reforça padrões (design/módulos/páginas).
 * Cada revalidação/falha os penaliza. Os melhores são injetados nos prompts.
 */

type Pattern = { kind: string; pattern: string };

function safe(str: unknown, max = 60): string {
  return String(str ?? "").trim().slice(0, max).toLowerCase().replace(/\s+/g, "_");
}

/** Extrai patterns identificáveis de um spec/blueprint gerado. */
export function extractPatterns(spec: unknown): Pattern[] {
  const s = (spec ?? {}) as Record<string, unknown>;
  const bp = (s.blueprint ?? {}) as Record<string, unknown>;
  const design = (bp.design ?? {}) as Record<string, unknown>;
  const modules = Array.isArray(bp.modules) ? bp.modules : [];
  const pages = Array.isArray(bp.pages) ? bp.pages : [];
  const out: Pattern[] = [];
  if (design.mood) out.push({ kind: "design", pattern: `mood:${safe(design.mood)}` });
  if (design.font) out.push({ kind: "design", pattern: `font:${safe(design.font)}` });
  if (design.layout) out.push({ kind: "design", pattern: `layout:${safe(design.layout)}` });
  if (design.density) out.push({ kind: "design", pattern: `density:${safe(design.density)}` });
  for (const m of modules.slice(0, 6)) {
    const name = safe((m as { name?: string }).name);
    if (name) out.push({ kind: "module", pattern: `module:${name}` });
  }
  for (const p of pages.slice(0, 10)) {
    const t = safe((p as { type?: string }).type);
    const slug = safe((p as { slug?: string }).slug);
    if (t) out.push({ kind: "page", pattern: `page:${t}` });
    if (slug) out.push({ kind: "page", pattern: `slug:${slug}` });
    const sections = Array.isArray((p as { sections?: unknown[] }).sections) ? (p as { sections: unknown[] }).sections : [];
    for (const sec of sections.slice(0, 6)) {
      const k = safe((sec as { kind?: string }).kind);
      if (k) out.push({ kind: "section", pattern: `section:${k}` });
    }
  }
  // dedupe
  const seen = new Set<string>();
  return out.filter((p) => (seen.has(p.pattern) ? false : (seen.add(p.pattern), true)));
}

/** Registra sucesso ou falha de um conjunto de padrões. Nunca lança.
 *  R31 — quando `niche` presente, isola padrões por `${category}:${niche}`. */
export async function recordPatterns(
  category: string,
  patterns: Pattern[],
  success: boolean,
  niche?: string | null,
): Promise<void> {
  if (!patterns.length) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const cat = safe(category || "saas");
    const key = niche ? `${cat}:${safe(niche)}` : cat;
    await Promise.all(patterns.map((p) =>
      (supabaseAdmin as unknown as { rpc: (n: string, a: unknown) => Promise<{ error: unknown }> }).rpc(
        "record_learning_pattern",
        { _category: key, _pattern: p.pattern, _kind: p.kind, _success: success, _example: {} },
      ),
    ));
  } catch (err) {
    console.warn("[learning] falha ao registrar padrão:", (err as Error).message);
  }
}

/** Carrega os melhores padrões da categoria e devolve como directive de prompt.
 *  R31 — quando `niche` presente, lê apenas `${category}:${niche}` (isolamento estrito). */
export async function loadLearningDirective(category: string, niche?: string | null, limit = 12): Promise<string> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const cat = safe(category || "saas");
    const key = niche ? `${cat}:${safe(niche)}` : cat;
    const { data } = await (supabaseAdmin as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (c: string, v: string) => {
            order: (c: string, o: { ascending: boolean }) => {
              limit: (n: number) => Promise<{ data: Array<{ pattern: string; kind: string; weight: number; success_count: number; fail_count: number }> | null }>;
            };
          };
        };
      };
    })
      .from("system_learning_patterns")
      .select("pattern,kind,weight,success_count,fail_count")
      .eq("category", key)
      .order("weight", { ascending: false })
      .limit(limit * 2);
    const rows = data ?? [];
    if (!rows.length) return "";
    const good = rows.filter((r) => r.weight > 0).slice(0, limit);
    const bad = rows.filter((r) => r.weight < 0).slice(-6);
    if (!good.length && !bad.length) return "";
    const lines = [`APRENDIZADO ACUMULADO${niche ? ` (nicho: ${niche})` : ""} — reforce o que funciona, evite o que não funciona:`];
    if (good.length) lines.push(`PREFERIR (padrões com histórico positivo): ${good.map((g) => g.pattern).join(", ")}`);
    if (bad.length) lines.push(`EVITAR (padrões que precisaram ser refeitos): ${bad.map((b) => b.pattern).join(", ")}`);
    return lines.join("\n");
  } catch (err) {
    console.warn("[learning] falha ao carregar diretiva:", (err as Error).message);
    return "";
  }
}

