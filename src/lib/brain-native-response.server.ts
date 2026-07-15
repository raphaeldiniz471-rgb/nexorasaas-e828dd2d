/**
 * FASE 7.7 — NATIVE RESPONSE PRODUCER
 *
 * Inverte o fluxo: os cérebros passam a PRODUZIR a resposta final a partir de
 * knowledge_blocks, templates, patterns e componentes armazenados. O Gateway
 * externo só é chamado quando a confiança nativa fica abaixo do threshold.
 *
 * Sem novos módulos, sem novas tabelas. Reutiliza o que a Fase 7.2/7.5 já criou.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

export interface NativeComposeInput {
  brainId: string;
  domain: string;
  objective: string;
  prompt: string;
  threshold?: number; // default 0.7
}

export interface NativeComposeResult {
  text: string;
  confidence: number;
  used: {
    blocks: number;
    templates: number;
    patterns: number;
    components: number;
  };
  passed: boolean; // confidence >= threshold
}

/**
 * Compõe uma resposta nativa a partir dos ativos cognitivos do cérebro.
 * Retorna passed=false quando não houver ativos suficientes — o chamador
 * deverá então acionar o fallback (Gateway).
 */
export async function composeNativeResponse(
  input: NativeComposeInput,
): Promise<NativeComposeResult> {
  const threshold = input.threshold ?? 0.7;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const admin: Admin = supabaseAdmin;

  const [blocks, templates, patterns, components] = await Promise.all([
    admin
      .from("nexora_brain_knowledge_blocks")
      .select("title, content")
      .eq("brain_id", input.brainId)
      .limit(6),
    admin
      .from("nexora_brain_templates")
      .select("name, body")
      .limit(4),
    admin
      .from("nexora_brain_patterns")
      .select("name, body")
      .limit(4),
    admin
      .from("nexora_brain_components")
      .select("name, body")
      .limit(6),
  ]);

  const b = blocks.data ?? [];
  const t = templates.data ?? [];
  const p = patterns.data ?? [];
  const c = components.data ?? [];

  const totalAssets = b.length + t.length + p.length + c.length;
  // confiança nativa cresce com a quantidade e diversidade de ativos.
  const diversity =
    (b.length > 0 ? 1 : 0) +
    (t.length > 0 ? 1 : 0) +
    (p.length > 0 ? 1 : 0) +
    (c.length > 0 ? 1 : 0);
  const confidence = Math.min(
    1,
    0.15 * diversity + 0.05 * Math.min(totalAssets, 8),
  );

  const passed = confidence >= threshold;

  // Montagem: concatena os ativos mais relevantes num texto de resposta.
  const parts: string[] = [];
  if (b.length)
    parts.push(
      b
        .map(
          (x: { title?: string; content?: string }) =>
            `# ${x.title ?? ""}\n${x.content ?? ""}`,
        )
        .join("\n\n"),
    );
  if (t.length)
    parts.push(
      t
        .map((x: { body?: string }) => x.body ?? "")
        .filter(Boolean)
        .join("\n"),
    );
  if (c.length)
    parts.push(
      c
        .map((x: { body?: string }) => x.body ?? "")
        .filter(Boolean)
        .join("\n"),
    );

  const text = parts.join("\n\n").trim() || input.objective;

  return {
    text,
    confidence,
    used: {
      blocks: b.length,
      templates: t.length,
      patterns: p.length,
      components: c.length,
    },
    passed,
  };
}
