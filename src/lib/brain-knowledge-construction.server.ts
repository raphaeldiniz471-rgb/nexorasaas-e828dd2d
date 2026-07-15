/**
 * NEXORA 6.2 — BRAIN KNOWLEDGE CONSTRUCTION ENGINE
 *
 * Transforma toda geração aprovada em componentes reutilizáveis por cérebro.
 * Fluxo: Memória → Pattern → Template → Componente → Conhecimento → Biblioteca → Inferência Nativa.
 *
 * Sub-motores in-file (leves, sem overhead):
 *  - Extractor: extrai componentes de outputs aprovados
 *  - Composer: monta resposta a partir de componentes existentes
 *  - Librarian: dedup, versionamento, arquivamento, ranking
 *  - Validator: qualidade, conflitos, dependências
 *  - Independence: métricas de cobertura nativa por cérebro
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const MIN_BODY = 40;
const DUP_THRESHOLD = 0.85;

function signatureOf(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 8)
    .sort()
    .join(" ");
}

function keywordsOf(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 3),
    ),
  ).slice(0, 24);
}

function jaccard(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const sa = new Set(a);
  const sb = new Set(b);
  let inter = 0;
  sa.forEach((x) => { if (sb.has(x)) inter++; });
  return inter / (sa.size + sb.size - inter);
}

export interface ComponentRow {
  id: string;
  brain_name: string;
  name: string;
  category: string;
  body: string;
  keywords: string[];
  quality: number;
  usage_count: number;
  version: number;
}

/** Extrai/atualiza um componente a partir de uma geração aprovada. */
export async function extractComponent(input: {
  brainName: string;
  task: string;
  output: string;
  category?: string;
  subcategory?: string;
  quality: number;
}): Promise<{ componentId?: string; created?: boolean; merged?: boolean }> {
  if (!input.output || input.output.length < MIN_BODY) return {};
  const sig = signatureOf(input.task || input.output.slice(0, 200));
  const kws = keywordsOf(`${input.task} ${input.output.slice(0, 400)}`);
  const category = input.category || "generic";
  const name = (input.task || sig || "component").slice(0, 80).trim() || "component";

  try {
    // Validator + Librarian: procura componente similar ativo do mesmo cérebro/categoria.
    const { data: candidates } = await supabaseAdmin
      .from("nexora_brain_components" as never)
      .select("id, name, body, keywords, quality, usage_count, version, signature")
      .eq("brain_name", input.brainName)
      .eq("category", category)
      .eq("active", true)
      .overlaps("keywords", kws.length ? kws : ["_"])
      .limit(5);

    const list = (candidates ?? []) as Array<ComponentRow & { signature?: string }>;
    const match = list.find((c) => c.signature === sig)
      ?? list.find((c) => jaccard(c.keywords, kws) >= DUP_THRESHOLD);

    if (match) {
      // Component Evolution: nova versão preserva histórico, atualiza métricas.
      const usage = (match.usage_count ?? 0) + 1;
      const q = ((match.quality ?? 0.5) * (usage - 1) + input.quality) / usage;
      const nextVersion = (match.version ?? 1) + (input.quality > match.quality + 0.1 ? 1 : 0);

      if (nextVersion > match.version) {
        await supabaseAdmin.from("nexora_brain_component_versions" as never).insert({
          component_id: match.id,
          version: match.version,
          body: match.body,
          quality: match.quality,
          changelog: "auto-evolved",
        } as never);
        await supabaseAdmin
          .from("nexora_brain_components" as never)
          .update({
            body: input.output.slice(0, 12000),
            quality: q,
            usage_count: usage,
            success_count: (match as { success_count?: number }).success_count ?? 0,
            version: nextVersion,
            last_used_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          } as never)
          .eq("id", match.id);
      } else {
        await supabaseAdmin
          .from("nexora_brain_components" as never)
          .update({
            quality: q,
            usage_count: usage,
            last_used_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          } as never)
          .eq("id", match.id);
      }
      return { componentId: match.id, merged: true };
    }

    // Criação inicial.
    const { data: created } = await supabaseAdmin
      .from("nexora_brain_components" as never)
      .insert({
        brain_name: input.brainName,
        name,
        category,
        subcategory: input.subcategory ?? null,
        description: input.task?.slice(0, 300) ?? null,
        keywords: kws,
        signature: sig,
        body: input.output.slice(0, 12000),
        quality: input.quality,
        confidence: Math.min(1, input.quality),
        score: input.quality,
        usage_count: 1,
        success_count: 1,
        last_used_at: new Date().toISOString(),
        active: true,
      } as never)
      .select("id")
      .single();
    const cid = (created as { id?: string } | null)?.id;
    return { componentId: cid, created: !!cid };
  } catch (err) {
    console.warn("[knowledge-construction] extract failed", err);
    return {};
  }
}

/** Composer: procura componente adequado para responder nativamente. */
export async function assembleFromComponents(input: {
  brainName: string;
  task: string;
}): Promise<{ hit: boolean; output: string; componentId?: string; relevance: number }> {
  const sig = signatureOf(input.task);
  const kws = keywordsOf(input.task);
  try {
    const { data: exact } = await supabaseAdmin
      .from("nexora_brain_components" as never)
      .select("id, body, quality, keywords")
      .eq("brain_name", input.brainName)
      .eq("signature", sig)
      .eq("active", true)
      .order("quality", { ascending: false })
      .limit(1);
    const e = (exact?.[0] ?? null) as { id: string; body: string; quality: number; keywords: string[] } | null;
    if (e) return { hit: true, output: e.body, componentId: e.id, relevance: 1 };

    if (!kws.length) return { hit: false, output: "", relevance: 0 };
    const { data: fuzzy } = await supabaseAdmin
      .from("nexora_brain_components" as never)
      .select("id, body, quality, keywords")
      .eq("brain_name", input.brainName)
      .eq("active", true)
      .overlaps("keywords", kws)
      .order("quality", { ascending: false })
      .limit(3);
    const rows = (fuzzy ?? []) as Array<{ id: string; body: string; quality: number; keywords: string[] }>;
    let best: { id: string; body: string; rel: number } | null = null;
    for (const r of rows) {
      const rel = jaccard(r.keywords, kws) * Math.max(0.3, r.quality);
      if (!best || rel > best.rel) best = { id: r.id, body: r.body, rel };
    }
    if (best && best.rel >= 0.35) {
      return { hit: true, output: best.body, componentId: best.id, relevance: best.rel };
    }
    return { hit: false, output: "", relevance: 0 };
  } catch (err) {
    console.warn("[knowledge-construction] assemble failed", err);
    return { hit: false, output: "", relevance: 0 };
  }
}

/** Registra relação no knowledge graph 2.0. */
export async function linkComponents(input: {
  source: string;
  target: string;
  relation: "uses" | "depends_on" | "replaces" | "improves" | "complements" | "conflicts_with";
}): Promise<void> {
  if (input.source === input.target) return;
  try {
    const { data: cur } = await supabaseAdmin
      .from("nexora_brain_component_relations" as never)
      .select("id, weight, observations")
      .eq("source_component_id", input.source)
      .eq("target_component_id", input.target)
      .eq("relation", input.relation)
      .maybeSingle();
    if (cur) {
      const c = cur as { id: string; weight: number; observations: number };
      await supabaseAdmin
        .from("nexora_brain_component_relations" as never)
        .update({
          weight: c.weight + 1,
          observations: c.observations + 1,
          updated_at: new Date().toISOString(),
        } as never)
        .eq("id", c.id);
    } else {
      await supabaseAdmin.from("nexora_brain_component_relations" as never).insert({
        source_component_id: input.source,
        target_component_id: input.target,
        relation: input.relation,
      } as never);
    }
  } catch (err) {
    console.warn("[knowledge-construction] link failed", err);
  }
}

/** Atualiza métricas de independência do cérebro após inferência. */
export async function updateIndependence(input: {
  brainName: string;
  wasNative: boolean;
  usedComponent: boolean;
  usedPattern: boolean;
  usedTemplate: boolean;
}): Promise<void> {
  try {
    const { data: cur } = await supabaseAdmin
      .from("nexora_brain_independence" as never)
      .select("*")
      .eq("brain_name", input.brainName)
      .maybeSingle();
    const row = (cur ?? null) as null | {
      total_inferences: number; native_inferences: number; fallback_inferences: number;
      component_coverage: number; pattern_coverage: number; template_coverage: number;
    };
    const total = (row?.total_inferences ?? 0) + 1;
    const native = (row?.native_inferences ?? 0) + (input.wasNative ? 1 : 0);
    const fallback = (row?.fallback_inferences ?? 0) + (input.wasNative ? 0 : 1);
    // média móvel simples 1/total.
    const bump = (prev: number, hit: boolean) => (prev * (total - 1) + (hit ? 1 : 0)) / total;
    const componentCov = bump(row?.component_coverage ?? 0, input.usedComponent);
    const patternCov = bump(row?.pattern_coverage ?? 0, input.usedPattern);
    const templateCov = bump(row?.template_coverage ?? 0, input.usedTemplate);
    const nativeCov = native / total;
    const assemblyCov = Math.max(componentCov, patternCov, templateCov);
    const independence = 0.5 * nativeCov + 0.3 * componentCov + 0.1 * patternCov + 0.1 * templateCov;
    const reuseRate = componentCov;

    await supabaseAdmin.from("nexora_brain_independence" as never).upsert(
      {
        brain_name: input.brainName,
        native_coverage: nativeCov,
        component_coverage: componentCov,
        pattern_coverage: patternCov,
        template_coverage: templateCov,
        assembly_coverage: assemblyCov,
        independence_score: independence,
        reuse_rate: reuseRate,
        total_inferences: total,
        native_inferences: native,
        fallback_inferences: fallback,
        updated_at: new Date().toISOString(),
      } as never,
      { onConflict: "brain_name" } as never,
    );
  } catch (err) {
    console.warn("[knowledge-construction] independence failed", err);
  }
}

export const brainKnowledgeConstruction = {
  extractComponent,
  assembleFromComponents,
  linkComponents,
  updateIndependence,
};
