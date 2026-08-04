/**
 * NEXORA 6.1 — BRAIN NATIVE INFERENCE ENGINE
 *
 * Cada cérebro tenta produzir a resposta a partir do próprio conhecimento
 * acumulado (patterns, templates, memory, rules) ANTES de recorrer ao
 * motor externo (aiGateway). O `nativeScore` reflete quanto da resposta
 * foi produzido nativamente.
 *
 * Sub-engines (leves, in-file, sem overhead):
 *  - Knowledge: memória + rules ativas
 *  - Pattern: assinatura de intenção → output aprovado
 *  - Template: nome do template → corpo aprovado
 *  - Rule: regras ativas (nexora_brain_rules)
 *  - Validation: checa mínimo de conteúdo
 *  - Confidence: score dinâmico
 *  - Experience: registra reuso após execução
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { retrieveBrainMemory } from "@/lib/brain-memory.server";
import {
  assembleFromComponents,
  extractComponent,
  updateIndependence,
} from "@/lib/brain-knowledge-construction.server";

const NATIVE_THRESHOLD = 0.6; // acima disso, dispensa fallback externo

function signatureOf(task: string): string {
  return task
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 8)
    .sort()
    .join(" ");
}

function keywordsOf(task: string): string[] {
  return task
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 20);
}

export interface NativeAttempt {
  brain: string;
  hit: boolean;
  nativeScore: number;
  output: string;
  sources: Record<string, unknown>;
  patternId?: string;
  templateId?: string;
  componentId?: string;
}

/** Tenta responder nativamente. Retorna hit=false quando o cérebro não tem material suficiente. */
export async function nativeInfer(input: {
  brainName: string;
  specialty: string;
  task: string;
  niche?: string | null;
}): Promise<NativeAttempt> {
  const sig = signatureOf(input.task);
  const kws = keywordsOf(input.task);
  const sources: Record<string, unknown> = {};
  let score = 0;
  let output = "";
  let patternId: string | undefined;
  let templateId: string | undefined;
  let componentId: string | undefined;

  // Component Assembly (6.2): biblioteca viva do cérebro tem prioridade.
  const asm = await assembleFromComponents({ brainName: input.brainName, task: input.task });
  if (asm.hit) {
    output = asm.output;
    score += 0.55 * Math.max(0.3, asm.relevance);
    componentId = asm.componentId;
    sources.component = { id: asm.componentId, relevance: asm.relevance };
  }

  // Pattern Engine: assinatura exata (só se ainda não temos output de componente).
  const { data: pattern } = output ? { data: null } : await supabaseAdmin
    .from("nexora_brain_patterns" as never)
    .select("id, output, quality, reuse_count")
    .eq("brain_name", input.brainName)
    .eq("signature", sig)
    .eq("active", true)
    .maybeSingle();
  if (pattern) {
    const p = pattern as { id: string; output: string; quality: number };
    output = p.output;
    score += 0.5 * Math.max(0.2, p.quality);
    patternId = p.id;
    sources.pattern = { id: p.id, quality: p.quality };
  } else if (kws.length) {
    // Pattern fuzzy via keywords overlap.
    const { data: fuzzy } = await supabaseAdmin
      .from("nexora_brain_patterns" as never)
      .select("id, output, quality, keywords")
      .eq("brain_name", input.brainName)
      .eq("active", true)
      .overlaps("keywords", kws)
      .order("quality", { ascending: false })
      .limit(1);
    const first = (fuzzy?.[0] ?? null) as { id: string; output: string; quality: number; keywords: string[] } | null;
    if (first) {
      const overlap = first.keywords.filter((k) => kws.includes(k)).length;
      const rel = overlap / Math.max(kws.length, first.keywords.length);
      if (rel >= 0.4) {
        output = first.output;
        score += 0.35 * rel * Math.max(0.2, first.quality);
        patternId = first.id;
        sources.pattern_fuzzy = { id: first.id, relevance: rel };
      }
    }
  }

  // Template Engine: se pattern não deu, tenta template por keywords.
  if (!output && kws.length) {
    const { data: tpl } = await supabaseAdmin
      .from("nexora_brain_templates" as never)
      .select("id, body, quality, keywords, name")
      .eq("brain_name", input.brainName)
      .eq("active", true)
      .overlaps("keywords", kws)
      .order("quality", { ascending: false })
      .limit(1);
    const first = (tpl?.[0] ?? null) as { id: string; body: string; quality: number; keywords: string[]; name: string } | null;
    if (first) {
      const overlap = first.keywords.filter((k) => kws.includes(k)).length;
      const rel = overlap / Math.max(kws.length, first.keywords.length);
      if (rel >= 0.3) {
        output = first.body;
        score += 0.3 * rel * Math.max(0.2, first.quality);
        templateId = first.id;
        sources.template = { id: first.id, name: first.name, relevance: rel };
      }
    }
  }

  // Knowledge Engine: memória top do cérebro adiciona confiança.
  // R31 — isolamento estrito: memória filtrada por nicho quando informado.
  const mems = await retrieveBrainMemory({
    brainName: input.brainName,
    flow: input.specialty,
    niche: input.niche ?? undefined,
    limit: 5,
  }).catch(() => []);
  if (mems.length) {
    score += Math.min(0.2, mems.length * 0.04);
    sources.memory = { count: mems.length };
  }

  // Rule Engine: regras ativas contam como reforço estrutural.
  const { count: rulesCount } = await supabaseAdmin
    .from("nexora_brain_rules" as never)
    .select("id", { count: "exact", head: true })
    .eq("active", true)
    .or(`scope.eq.global,scope.eq.${input.specialty}`);
  if ((rulesCount ?? 0) > 0) {
    score += Math.min(0.1, (rulesCount ?? 0) * 0.01);
    sources.rules = { count: rulesCount };
  }

  // Validation Engine: precisa ter output mínimo.
  const hit = !!output && output.length >= 20 && score >= NATIVE_THRESHOLD;

  return {
    brain: input.brainName,
    hit,
    nativeScore: Math.min(1, score),
    output,
    sources,
    patternId,
    templateId,
    componentId,
  };
}

/** Experience Engine: registra reuso/aprovação de padrões, templates e componentes. */
export async function recordExperience(input: {
  brainName: string;
  task: string;
  output: string;
  quality: number;
  success: boolean;
  usedPatternId?: string;
  usedTemplateId?: string;
  usedComponentId?: string;
  wasNative?: boolean;
  category?: string;
}): Promise<void> {
  try {
    // Atualiza contadores de reuso quando um item foi de fato usado.
    if (input.usedPatternId) {
      
      const { data: cur } = await supabaseAdmin
        .from("nexora_brain_patterns" as never)
        .select("reuse_count, success_count, failure_count, quality")
        .eq("id", input.usedPatternId)
        .maybeSingle();
      const p = (cur ?? {}) as { reuse_count?: number; success_count?: number; failure_count?: number; quality?: number };
      const reuse = (p.reuse_count ?? 0) + 1;
      const succ = (p.success_count ?? 0) + (input.success ? 1 : 0);
      const fail = (p.failure_count ?? 0) + (input.success ? 0 : 1);
      const q = ((p.quality ?? 0.5) * (reuse - 1) + input.quality) / reuse;
      await supabaseAdmin
        .from("nexora_brain_patterns" as never)
        .update({ reuse_count: reuse, success_count: succ, failure_count: fail, quality: q } as never)
        .eq("id", input.usedPatternId);
    }
    if (input.usedTemplateId) {
      const { data: cur } = await supabaseAdmin
        .from("nexora_brain_templates" as never)
        .select("reuse_count, quality")
        .eq("id", input.usedTemplateId)
        .maybeSingle();
      const t = (cur ?? {}) as { reuse_count?: number; quality?: number };
      const reuse = (t.reuse_count ?? 0) + 1;
      const q = ((t.quality ?? 0.5) * (reuse - 1) + input.quality) / reuse;
      await supabaseAdmin
        .from("nexora_brain_templates" as never)
        .update({ reuse_count: reuse, quality: q } as never)
        .eq("id", input.usedTemplateId);
    }

    // Se a resposta foi de alta qualidade e ainda não existe pattern, registra um novo.
    if (input.success && input.quality >= 0.75 && !input.usedPatternId) {
      const sig = signatureOf(input.task);
      const kws = keywordsOf(input.task);
      if (sig && input.output.length >= 40) {
        await supabaseAdmin
          .from("nexora_brain_patterns" as never)
          .upsert(
            {
              brain_name: input.brainName,
              signature: sig,
              keywords: kws,
              output: input.output.slice(0, 8000),
              quality: input.quality,
              reuse_count: 0,
              success_count: 1,
              active: true,
            } as never,
            { onConflict: "brain_name,signature" } as never,
          );
      }
    }

    // 6.2: Component Extraction + Independence tracking.
    if (input.success && input.quality >= 0.7) {
      await extractComponent({
        brainName: input.brainName,
        task: input.task,
        output: input.output,
        category: input.category,
        quality: input.quality,
      });
    }
    await updateIndependence({
      brainName: input.brainName,
      wasNative: !!input.wasNative,
      usedComponent: !!input.usedComponentId,
      usedPattern: !!input.usedPatternId,
      usedTemplate: !!input.usedTemplateId,
    });
  } catch (err) {
    console.warn("[native-inference] experience update failed", err);
  }
}

export const brainNativeInference = { nativeInfer, recordExperience, NATIVE_THRESHOLD };
