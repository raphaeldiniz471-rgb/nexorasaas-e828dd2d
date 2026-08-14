/**
 * SYSTEM LEARNING — memória coletiva de padrões que dão certo/errado.
 * Cada projeto gerado com sucesso reforça padrões (design/módulos/páginas).
 * Cada revalidação/falha os penaliza. Os melhores são injetados nos prompts.
 */
function safe(str, max = 60) {
    return String(str ?? "").trim().slice(0, max).toLowerCase().replace(/\s+/g, "_");
}
/** Extrai patterns identificáveis de um spec/blueprint gerado. */
export function extractPatterns(spec) {
    const s = (spec ?? {});
    const bp = (s.blueprint ?? {});
    const design = (bp.design ?? {});
    const modules = Array.isArray(bp.modules) ? bp.modules : [];
    const pages = Array.isArray(bp.pages) ? bp.pages : [];
    const out = [];
    if (design.mood)
        out.push({ kind: "design", pattern: `mood:${safe(design.mood)}` });
    if (design.font)
        out.push({ kind: "design", pattern: `font:${safe(design.font)}` });
    if (design.layout)
        out.push({ kind: "design", pattern: `layout:${safe(design.layout)}` });
    if (design.density)
        out.push({ kind: "design", pattern: `density:${safe(design.density)}` });
    for (const m of modules.slice(0, 6)) {
        const name = safe(m.name);
        if (name)
            out.push({ kind: "module", pattern: `module:${name}` });
    }
    for (const p of pages.slice(0, 10)) {
        const t = safe(p.type);
        const slug = safe(p.slug);
        if (t)
            out.push({ kind: "page", pattern: `page:${t}` });
        if (slug)
            out.push({ kind: "page", pattern: `slug:${slug}` });
        const sections = Array.isArray(p.sections) ? p.sections : [];
        for (const sec of sections.slice(0, 6)) {
            const k = safe(sec.kind);
            if (k)
                out.push({ kind: "section", pattern: `section:${k}` });
        }
    }
    // dedupe
    const seen = new Set();
    return out.filter((p) => (seen.has(p.pattern) ? false : (seen.add(p.pattern), true)));
}
/** Registra sucesso ou falha de um conjunto de padrões. Nunca lança.
 *  R31 — quando `niche` presente, isola padrões por `${category}:${niche}`. */
export async function recordPatterns(category, patterns, success, niche) {
    if (!patterns.length)
        return;
    try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const cat = safe(category || "saas");
        const key = niche ? `${cat}:${safe(niche)}` : cat;
        await Promise.all(patterns.map((p) => supabaseAdmin.rpc("record_learning_pattern", { _category: key, _pattern: p.pattern, _kind: p.kind, _success: success, _example: {} })));
    }
    catch (err) {
        console.warn("[learning] falha ao registrar padrão:", err.message);
    }
}
/** Carrega os melhores padrões da categoria e devolve como directive de prompt.
 *  R31 — quando `niche` presente, lê apenas `${category}:${niche}` (isolamento estrito). */
export async function loadLearningDirective(category, niche, limit = 12) {
    try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const cat = safe(category || "saas");
        const key = niche ? `${cat}:${safe(niche)}` : cat;
        const { data } = await supabaseAdmin
            .from("system_learning_patterns")
            .select("pattern,kind,weight,success_count,fail_count")
            .eq("category", key)
            .order("weight", { ascending: false })
            .limit(limit * 2);
        const rows = data ?? [];
        if (!rows.length)
            return "";
        const good = rows.filter((r) => r.weight > 0).slice(0, limit);
        const bad = rows.filter((r) => r.weight < 0).slice(-6);
        if (!good.length && !bad.length)
            return "";
        const lines = [`APRENDIZADO ACUMULADO${niche ? ` (nicho: ${niche})` : ""} — reforce o que funciona, evite o que não funciona:`];
        if (good.length)
            lines.push(`PREFERIR (padrões com histórico positivo): ${good.map((g) => g.pattern).join(", ")}`);
        if (bad.length)
            lines.push(`EVITAR (padrões que precisaram ser refeitos): ${bad.map((b) => b.pattern).join(", ")}`);
        return lines.join("\n");
    }
    catch (err) {
        console.warn("[learning] falha ao carregar diretiva:", err.message);
        return "";
    }
}
