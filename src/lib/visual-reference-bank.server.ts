/**
 * Nexora — Banco Inteligente de Referências Visuais.
 *
 * Memória visual permanente do Criador de SaaS: analisa, cataloga, cura
 * qualidade/diversidade e expande automaticamente a biblioteca. Servem
 * SOMENTE como inspiração — nunca são copiadas literalmente.
 *
 * Server-only. Escrita via service role (supabaseAdmin) — leitura no
 * pipeline SaaS via findReferences().
 */

const GATEWAY = "https://ai.gateway.lovable.dev/v1";
const ANALYSIS_MODEL = "google/gemini-3-flash-preview";
const IMAGE_MODEL = "openai/gpt-image-2";
const BUCKET = "nexora-visual-refs";
const MIN_QUALITY = 0.75;
const TARGET_PER_PAIR = 6;
const MAX_EXPAND_PER_TICK = 12;

export type VRefCategory =
  | "landing" | "dashboard" | "crm" | "erp" | "finance" | "agenda"
  | "marketplace" | "health" | "gym" | "education" | "restaurant"
  | "hotel" | "petshop" | "login" | "signup" | "settings" | "profile"
  | "reports" | "tables" | "charts" | "cards" | "forms" | "components"
  | "mobile" | "desktop" | "other";

export type VRefRecord = {
  id: string;
  image_url: string;
  storage_path: string | null;
  source: "user_upload" | "ai_generated" | "seed" | "external";
  category: string;
  niche: string | null;
  device: "desktop" | "tablet" | "mobile";
  analysis: Record<string, unknown>;
  palette: string[];
  tags: string[];
  quality_score: number;
  diversity_hash: string | null;
  status: "active" | "rejected" | "duplicate" | "pending";
};

type AnalysisResult = {
  category: VRefCategory;
  niche: string | null;
  device: "desktop" | "tablet" | "mobile";
  tags: string[];
  palette: string[];
  quality_score: number;
  diversity_hash: string;
  analysis: {
    style: string;
    typography: string;
    spacing: string;
    hierarchy: string;
    layout: string;
    components: string[];
    ux_patterns: string[];
    navigation: string;
    professionalism: string;
    identity: string;
    responsiveness: string;
    issues?: string[];
  };
};

function requireKey(): string {
  const k = process.env.LOVABLE_API_KEY;
  if (!k) throw new Error("LOVABLE_API_KEY ausente");
  return k;
}

/**
 * Analisa uma imagem via Lovable AI Gateway e retorna metadados estruturados.
 */
export async function analyzeReference(imageUrl: string): Promise<AnalysisResult> {
  const key = requireKey();
  const res = await fetch(`${GATEWAY}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
    body: JSON.stringify({
      model: ANALYSIS_MODEL,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "Você é um curador sênior de UI/UX. Analise a imagem e retorne SOMENTE JSON válido no schema pedido. Seja rigoroso na avaliação de qualidade profissional (0..1).",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analise esta referência visual e retorne JSON com:
{
  "category": "landing|dashboard|crm|erp|finance|agenda|marketplace|health|gym|education|restaurant|hotel|petshop|login|signup|settings|profile|reports|tables|charts|cards|forms|components|mobile|desktop|other",
  "niche": "string ou null (ex.: fintech, saude, ecommerce)",
  "device": "desktop|tablet|mobile",
  "tags": ["até 10 tags curtas em kebab-case"],
  "palette": ["#hex", "..."],
  "quality_score": 0.00,
  "diversity_hash": "assinatura curta layout+paleta+densidade (ex.: 'dark-sidebar-kpi-purple')",
  "analysis": {
    "style": "...", "typography": "...", "spacing": "...", "hierarchy": "...",
    "layout": "...", "components": ["..."], "ux_patterns": ["..."],
    "navigation": "...", "professionalism": "alto|medio|baixo",
    "identity": "...", "responsiveness": "...",
    "issues": ["opcional"]
  }
}
Reprove (quality_score < 0.6) imagens com baixa resolução, aparência amadora, poluição visual ou componentes mal organizados.`,
            },
            { type: "image_url", image_url: { url: imageUrl } },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`analyzeReference failed ${res.status}: ${t.slice(0, 200)}`);
  }
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = json.choices?.[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(raw) as AnalysisResult;
  // Normalização defensiva
  parsed.tags = (parsed.tags ?? []).slice(0, 12).map((t) => String(t).toLowerCase());
  parsed.palette = (parsed.palette ?? []).slice(0, 8);
  parsed.quality_score = Math.max(0, Math.min(1, Number(parsed.quality_score ?? 0)));
  parsed.diversity_hash = String(parsed.diversity_hash ?? "").toLowerCase().replace(/\s+/g, "-").slice(0, 80) || null as unknown as string;
  return parsed;
}

/**
 * Ingere uma referência: analisa → quality gate → diversidade → persiste.
 */
export async function ingestReference(input: {
  imageUrl: string;
  source: VRefRecord["source"];
  storagePath?: string | null;
  hintNiche?: string | null;
}): Promise<{ status: "active" | "rejected" | "duplicate"; id?: string; reason?: string }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let analysis: AnalysisResult;
  try {
    analysis = await analyzeReference(input.imageUrl);
  } catch (e) {
    return { status: "rejected", reason: `analysis_error:${String((e as Error).message).slice(0, 80)}` };
  }

  if (analysis.quality_score < MIN_QUALITY) {
    return { status: "rejected", reason: `low_quality:${analysis.quality_score}` };
  }
  const issues = (analysis.analysis?.issues ?? []).map((x) => String(x).toLowerCase());
  if (issues.some((i) => /amateur|cluttered|broken|blurry|low[- ]res/.test(i))) {
    return { status: "rejected", reason: `issues:${issues.join(",").slice(0, 60)}` };
  }

  const niche = (input.hintNiche ?? analysis.niche ?? null)?.toLowerCase() ?? null;

  // Checagem de diversidade — se já existe MESMO hash (categoria+niche) e há ≥5 refs, marca duplicate.
  let existingQ = supabaseAdmin
    .from("nexora_visual_references")
    .select("id, diversity_hash")
    .eq("category", analysis.category)
    .eq("status", "active");
  existingQ = niche ? existingQ.eq("niche", niche) : existingQ.is("niche", null);
  const { data: existing } = await existingQ;
  const count = existing?.length ?? 0;
  const dupe = (existing ?? []).some((r) => r.diversity_hash === analysis.diversity_hash);
  const status: VRefRecord["status"] = dupe && count >= 5 ? "duplicate" : "active";

  const { data, error } = await supabaseAdmin
    .from("nexora_visual_references")
    .insert({
      image_url: input.imageUrl,
      storage_path: input.storagePath ?? null,
      source: input.source,
      category: analysis.category,
      niche,
      device: analysis.device,
      analysis: analysis.analysis as unknown as never,
      palette: analysis.palette,
      tags: analysis.tags,
      quality_score: analysis.quality_score,
      diversity_hash: analysis.diversity_hash,
      status,
    })
    .select("id")
    .maybeSingle();

  if (error) return { status: "rejected", reason: `db_error:${error.message.slice(0, 80)}` };
  return { status: status === "duplicate" ? "duplicate" : "active", id: data?.id };
}

/**
 * Consulta referências para o pipeline SaaS. Retorna metadados —
 * URLs são de uso interno do agente, nunca expostas ao usuário final.
 */
export async function findReferences(params: {
  niche?: string | null;
  category?: string | null;
  style?: string | null;
  device?: "desktop" | "mobile" | "tablet" | null;
  limit?: number;
}): Promise<VRefRecord[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const limit = Math.max(1, Math.min(params.limit ?? 6, 20));
  let q = supabaseAdmin
    .from("nexora_visual_references")
    .select("*")
    .eq("status", "active")
    .order("quality_score", { ascending: false })
    .order("usage_count", { ascending: true })
    .limit(limit * 2);
  if (params.category) q = q.eq("category", params.category);
  if (params.niche) q = q.eq("niche", params.niche.toLowerCase());
  if (params.device) q = q.eq("device", params.device);
  const { data } = await q;
  let rows = (data ?? []) as VRefRecord[];

  // Fallback: se nada bater no par exato, relaxa niche.
  if (rows.length === 0 && params.category) {
    const { data: d2 } = await supabaseAdmin
      .from("nexora_visual_references")
      .select("*")
      .eq("status", "active")
      .eq("category", params.category)
      .order("quality_score", { ascending: false })
      .limit(limit);
    rows = (d2 ?? []) as VRefRecord[];
  }

  // Priorizar diversidade: dedup por diversity_hash na resposta final.
  const seen = new Set<string>();
  const diverse = rows.filter((r) => {
    const k = r.diversity_hash ?? r.id;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  // Marcar uso (fire-and-forget)
  const ids = diverse.slice(0, limit).map((r) => r.id);
  if (ids.length) {
    void supabaseAdmin.rpc("noop_touch_vref").then(() => {}).catch(() => {});
    void supabaseAdmin
      .from("nexora_visual_references")
      .update({ usage_count: (undefined as unknown as number), last_used_at: new Date().toISOString() })
      .in("id", ids)
      // usage_count incrementado via SQL (não conseguimos +1 direto no client-js sem rpc)
      .then(() => {}, () => {});
  }
  return diverse.slice(0, limit);
}

/**
 * Gera novas referências para pares (category, niche) carentes.
 */
export async function expandLibrary(input: {
  category: VRefCategory;
  niche?: string | null;
  count?: number;
}): Promise<{ generated: number; kept: number; rejected: number }> {
  const key = requireKey();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const count = Math.max(1, Math.min(input.count ?? 3, 6));

  const stylePool = [
    "clean minimalista com muito whitespace, paleta neutra e destaque azul",
    "dark mode premium com glass morphism sutil e neon verde",
    "editorial serifado com tipografia grande e paleta terrosa",
    "brutalist grid com bordas fortes e paleta vibrante amarelo/preto",
    "corporate azul institucional com cards elevados e sombras suaves",
    "startup roxa com gradientes suaves e componentes arredondados",
  ];
  const results = { generated: 0, kept: 0, rejected: 0 };

  for (let i = 0; i < count; i += 1) {
    const style = stylePool[(Date.now() + i) % stylePool.length];
    const prompt =
      input.category === "dashboard"
        ? `Screenshot fotorrealista de um dashboard SaaS profissional para ${input.niche ?? "produto digital"}: sidebar de navegação, KPIs no topo, gráfico principal, tabela de dados com filtros, cards secundários. Estilo: ${style}. Alta densidade informacional, tipografia moderna, layout impecável, 1440x900, sem texto legível repetido, sem watermarks.`
        : input.category === "landing"
        ? `Screenshot fotorrealista de uma landing page SaaS moderna para ${input.niche ?? "produto digital"}: hero com CTA claro, prova social, features em grid, seção de pricing, footer. Estilo: ${style}. Design system consistente, 1440x900.`
        : `Screenshot fotorrealista de uma tela ${input.category} de SaaS profissional${input.niche ? ` para ${input.niche}` : ""}. Estilo: ${style}. Alta qualidade, 1440x900, sem watermarks.`;

    try {
      const res = await fetch(`${GATEWAY}/images/generations`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
        body: JSON.stringify({
          model: IMAGE_MODEL,
          prompt,
          size: "1536x1024",
          quality: "low",
          n: 1,
        }),
      });
      if (!res.ok) {
        results.rejected += 1;
        continue;
      }
      const j = (await res.json()) as { data?: Array<{ b64_json?: string }> };
      const b64 = j.data?.[0]?.b64_json;
      if (!b64) {
        results.rejected += 1;
        continue;
      }
      results.generated += 1;

      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const path = `${input.category}/${input.niche ?? "generic"}/${Date.now()}-${i}.png`;
      const up = await supabaseAdmin.storage.from(BUCKET).upload(path, bytes, {
        contentType: "image/png",
        upsert: false,
      });
      if (up.error) {
        results.rejected += 1;
        continue;
      }
      const signed = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(path, 60 * 60 * 24 * 365);
      const url = signed.data?.signedUrl;
      if (!url) {
        results.rejected += 1;
        continue;
      }
      const outcome = await ingestReference({
        imageUrl: url,
        source: "ai_generated",
        storagePath: path,
        hintNiche: input.niche ?? null,
      });
      if (outcome.status === "active") results.kept += 1;
      else results.rejected += 1;
    } catch {
      results.rejected += 1;
    }
  }
  return results;
}

/**
 * Detecta pares (category, niche) com poucas referências e expande.
 */
export async function runLibraryTick(): Promise<{
  expanded: number;
  details: Array<{ category: string; niche: string | null; kept: number; rejected: number }>;
}> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("nexora_visual_references")
    .select("category, niche")
    .eq("status", "active");
  const counts = new Map<string, number>();
  for (const row of data ?? []) {
    const k = `${row.category}::${row.niche ?? ""}`;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }

  // Pares críticos: categorias essenciais sempre monitoradas.
  const essentials: Array<{ category: VRefCategory; niche: string | null }> = [
    { category: "dashboard", niche: null },
    { category: "landing", niche: null },
    { category: "login", niche: null },
    { category: "tables", niche: null },
    { category: "forms", niche: null },
    { category: "reports", niche: null },
    { category: "settings", niche: null },
    { category: "mobile", niche: null },
  ];

  const details: Array<{ category: string; niche: string | null; kept: number; rejected: number }> = [];
  let expanded = 0;
  for (const pair of essentials) {
    if (expanded >= MAX_EXPAND_PER_TICK) break;
    const key = `${pair.category}::${pair.niche ?? ""}`;
    const c = counts.get(key) ?? 0;
    const missing = TARGET_PER_PAIR - c;
    if (missing <= 0) continue;
    const gen = Math.min(missing, 3, MAX_EXPAND_PER_TICK - expanded);
    const r = await expandLibrary({ category: pair.category, niche: pair.niche, count: gen });
    expanded += gen;
    details.push({ category: pair.category, niche: pair.niche, kept: r.kept, rejected: r.rejected });
  }
  return { expanded, details };
}

/**
 * Bloco textual injetado no prompt do agente de UI do pipeline SaaS.
 * Uso interno — nunca vaza URLs para o usuário final.
 */
export function buildReferenceBriefing(refs: VRefRecord[]): string {
  if (!refs.length) return "";
  const lines = refs.map((r, i) => {
    const a = r.analysis as Record<string, string> | undefined;
    return `#${i + 1} [${r.category}${r.niche ? "/" + r.niche : ""}] score=${r.quality_score} style=${a?.style ?? "?"} layout=${a?.layout ?? "?"} palette=${(r.palette ?? []).slice(0, 4).join(",")} tags=${(r.tags ?? []).slice(0, 6).join(",")}`;
  });
  return [
    "===== VISUAL REFERENCES (INSPIRAÇÃO — NUNCA COPIAR)",
    "Use as referências apenas como memória visual. Nunca reproduza layout/componentes literalmente.",
    "Respeite absolutamente a identidade escolhida no Discovery Wizard; a biblioteca é subordinada às respostas do usuário.",
    ...lines,
    "===== END VISUAL REFERENCES",
  ].join("\n");
}
