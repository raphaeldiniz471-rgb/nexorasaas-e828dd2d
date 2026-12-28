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

  const brainName = input.brainId.replace(/^brain_/, "").replace(/_/g, " ");
  const [blocks, templates, patterns, components] = await Promise.all([
    admin
      .from("nexora_brain_knowledge_blocks")
      .select("name, description, payload")
      .eq("brain", input.brainId)
      .eq("status", "active")
      .limit(6),
    admin
      .from("nexora_brain_templates")
      .select("name, body")
      .eq("brain_name", brainName)
      .eq("active", true)
      .order("quality", { ascending: false })
      .limit(4),
    admin
      .from("nexora_brain_patterns")
      .select("signature, output")
      .eq("brain_name", brainName)
      .eq("active", true)
      .order("quality", { ascending: false })
      .limit(4),
    admin
      .from("nexora_brain_components")
      .select("name, body")
      .eq("brain_name", brainName)
      .eq("active", true)
      .order("quality", { ascending: false })
      .limit(6),
  ]);

  const b = blocks.data ?? [];
  const t = templates.data ?? [];
  const p = patterns.data ?? [];
  const c = components.data ?? [];

  const totalAssets = b.length + t.length + p.length + c.length;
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

  const parts: string[] = [];
  if (b.length)
    parts.push(
      b
        .map((x: { name?: string; description?: string; payload?: unknown }) => {
          const body =
            x.description ??
            (x.payload && typeof x.payload === "object"
              ? JSON.stringify(x.payload)
              : String(x.payload ?? ""));
          return `# ${x.name ?? ""}\n${body}`;
        })
        .join("\n\n"),
    );
  if (t.length)
    parts.push(t.map((x: { body?: string }) => x.body ?? "").filter(Boolean).join("\n"));
  if (p.length)
    parts.push(p.map((x: { output?: string }) => x.output ?? "").filter(Boolean).join("\n"));
  if (c.length)
    parts.push(c.map((x: { body?: string }) => x.body ?? "").filter(Boolean).join("\n"));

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
