import { creativeFingerprint } from "./creative-blueprint";
const PROCESS_MEMORY = [];
const MAX_PROCESS = 200;
function entryFromBlueprint(bp, projectId) {
    return {
        projectId,
        niche: bp.niche.slug,
        signature: bp.signature,
        fingerprint: creativeFingerprint(bp),
        identity: {
            brand: bp.identity.brand,
            personality: bp.identity.personality,
            artDirection: bp.branding.artDirection,
            architecture: bp.designSystem.architectureId,
            colors: bp.designSystem.colors,
            typography: bp.designSystem.typography,
            grid: bp.designSystem.grid,
            motion: bp.designSystem.motion,
            hero: bp.landing.hero,
            cta: bp.landing.cta,
            sectionOrder: bp.landing.sectionOrder,
            layouts: bp.ui.layouts,
            components: bp.ui.components.slice(0, 24),
            animations: bp.microinteractions.animations,
            storytelling: bp.landing.storytelling,
            ux: bp.ux.flow,
        },
        createdAt: new Date().toISOString(),
    };
}
/** Carrega a memória criativa (mesmo nicho primeiro, depois global). */
export async function loadCreativeMemory(niche, limit = 40) {
    try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const q = supabaseAdmin
            .from("creative_memory")
            .select("project_id, niche, signature, fingerprint, identity, created_at")
            .order("created_at", { ascending: false })
            .limit(limit);
        const { data, error } = niche ? await q.eq("niche", niche) : await q;
        if (error || !data)
            throw new Error(error?.message ?? "sem dados");
        return data.map((r) => ({
            projectId: r.project_id ?? null,
            niche: r.niche ?? null,
            signature: r.signature ?? "",
            fingerprint: Array.isArray(r.fingerprint) ? r.fingerprint : [],
            identity: r.identity ?? {},
            createdAt: r.created_at ?? "",
        }));
    }
    catch {
        return PROCESS_MEMORY.filter((e) => !niche || e.niche === niche).slice(0, limit);
    }
}
/** Persiste a identidade criativa aprovada. */
export async function recordCreativeMemory(bp, projectId) {
    const entry = entryFromBlueprint(bp, projectId);
    PROCESS_MEMORY.unshift(entry);
    if (PROCESS_MEMORY.length > MAX_PROCESS)
        PROCESS_MEMORY.length = MAX_PROCESS;
    try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("creative_memory").insert({
            project_id: entry.projectId,
            niche: entry.niche,
            signature: entry.signature,
            fingerprint: entry.fingerprint,
            identity: entry.identity,
        });
    }
    catch (e) {
        console.warn("[creative-memory] persistência indisponível:", e.message);
    }
    return entry;
}
/** Similaridade Jaccard entre dois vetores criativos. */
export function creativeSimilarity(a, b) {
    if (!a.length || !b.length)
        return 0;
    const A = new Set(a.map((x) => x.toLowerCase()));
    const B = new Set(b.map((x) => x.toLowerCase()));
    let inter = 0;
    for (const x of A)
        if (B.has(x))
            inter++;
    const uni = new Set([...A, ...B]).size;
    return uni === 0 ? 0 : inter / uni;
}
export function compareWithMemory(bp, memory) {
    const fp = creativeFingerprint(bp);
    const others = memory.filter((m) => m.signature !== bp.signature);
    if (!others.length)
        return { max: 0, avg: 0, closest: null, compared: 0 };
    let max = 0, sum = 0, closest = null;
    for (const m of others) {
        const s = creativeSimilarity(fp, m.fingerprint);
        sum += s;
        if (s > max) {
            max = s;
            closest = m.projectId ?? m.signature;
        }
    }
    return { max, avg: sum / others.length, closest, compared: others.length };
}
