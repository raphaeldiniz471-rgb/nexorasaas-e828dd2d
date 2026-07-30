/**
 * NEXORA — CREATIVE MEMORY (memória criativa permanente).
 *
 * Registra a identidade criativa de cada projeto entregue (identidade, layout,
 * landing, componentes, cores, tipografia, branding, hero, CTA, estrutura,
 * UX, UI, animações, storytelling) para que o Creative Brain nunca repita
 * uma direção criativa já usada.
 *
 * Persistência: tabela `creative_memory` (Lovable Cloud). Se o banco não
 * estiver disponível, cai para memória de processo — nunca quebra o pipeline.
 */
import type { CreativeBlueprint } from "./creative-blueprint";
import { creativeFingerprint } from "./creative-blueprint";

export type CreativeMemoryEntry = {
  projectId: string | null;
  niche: string | null;
  signature: string;
  fingerprint: string[];
  identity: Record<string, unknown>;
  createdAt: string;
};

const PROCESS_MEMORY: CreativeMemoryEntry[] = [];
const MAX_PROCESS = 200;

function entryFromBlueprint(bp: CreativeBlueprint, projectId: string | null): CreativeMemoryEntry {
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
export async function loadCreativeMemory(niche: string | null, limit = 40): Promise<CreativeMemoryEntry[]> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const q = supabaseAdmin
      .from("creative_memory")
      .select("project_id, niche, signature, fingerprint, identity, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);
    const { data, error } = niche ? await q.eq("niche", niche) : await q;
    if (error || !data) throw new Error(error?.message ?? "sem dados");
    return (data as Array<Record<string, unknown>>).map((r) => ({
      projectId: (r.project_id as string) ?? null,
      niche: (r.niche as string) ?? null,
      signature: (r.signature as string) ?? "",
      fingerprint: Array.isArray(r.fingerprint) ? (r.fingerprint as string[]) : [],
      identity: (r.identity as Record<string, unknown>) ?? {},
      createdAt: (r.created_at as string) ?? "",
    }));
  } catch {
    return PROCESS_MEMORY.filter((e) => !niche || e.niche === niche).slice(0, limit);
  }
}

/** Persiste a identidade criativa aprovada. */
export async function recordCreativeMemory(bp: CreativeBlueprint, projectId: string | null): Promise<CreativeMemoryEntry> {
  const entry = entryFromBlueprint(bp, projectId);
  PROCESS_MEMORY.unshift(entry);
  if (PROCESS_MEMORY.length > MAX_PROCESS) PROCESS_MEMORY.length = MAX_PROCESS;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("creative_memory").insert({
      project_id: entry.projectId,
      niche: entry.niche,
      signature: entry.signature,
      fingerprint: entry.fingerprint,
      identity: entry.identity as never,
    });
  } catch (e) {
    console.warn("[creative-memory] persistência indisponível:", (e as Error).message);
  }
  return entry;
}

/** Similaridade Jaccard entre dois vetores criativos. */
export function creativeSimilarity(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const A = new Set(a.map((x) => x.toLowerCase()));
  const B = new Set(b.map((x) => x.toLowerCase()));
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  const uni = new Set([...A, ...B]).size;
  return uni === 0 ? 0 : inter / uni;
}

export type CreativeMemoryMatch = { max: number; avg: number; closest: string | null; compared: number };

export function compareWithMemory(bp: CreativeBlueprint, memory: CreativeMemoryEntry[]): CreativeMemoryMatch {
  const fp = creativeFingerprint(bp);
  const others = memory.filter((m) => m.signature !== bp.signature);
  if (!others.length) return { max: 0, avg: 0, closest: null, compared: 0 };
  let max = 0, sum = 0, closest: string | null = null;
  for (const m of others) {
    const s = creativeSimilarity(fp, m.fingerprint);
    sum += s;
    if (s > max) { max = s; closest = m.projectId ?? m.signature; }
  }
  return { max, avg: sum / others.length, closest, compared: others.length };
}
