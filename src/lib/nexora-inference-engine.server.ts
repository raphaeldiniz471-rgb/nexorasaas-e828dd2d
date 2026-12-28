/**
 * Nexora — Motor de Inferência.
 *
 * Substitui `composeNativeResponse`. Fluxo:
 *   1. Intent parsing (determinístico por palavras-chave e domínio).
 *   2. Roteamento para cérebros especializados.
 *   3. Retrieval multi-cérebro (blocks, templates, patterns, components).
 *   4. Composição por template filling + patterns.
 *   5. Resolução de conflitos (quality*confidence).
 *   6. Confidence real: coverage + quality + coherence.
 *
 * 100% local. Nenhum provedor externo é chamado.
 */

import { ensureBrainSeeded } from "@/lib/brain-knowledge-seeder.server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

export interface InferInput {
  brainName: string;
  domain: string;
  objective: string;
  prompt: string;
  context?: Record<string, unknown>;
  threshold?: number;
}

export interface InferResult {
  text: string;
  confidence: number;
  used: {
    brains: string[];
    blocks: number;
    templates: number;
    patterns: number;
    components: number;
  };
  facets: string[];
  passed: boolean;
}

// -------- Intent parsing --------

const INTENT_FACETS: Record<string, string[]> = {
  editor:      ["intent_visual", "intent_structure", "intent_data", "patch_shape"],
  design:      ["design_tokens", "quality_reference", "responsive_first"],
  marketing:   ["landing_3_layers", "prova_social", "cta_saas"],
  business:    ["crud_universal", "kpis_por_entidade", "auditoria"],
  ui:          ["layer_marketing", "layer_auth", "layer_product", "hero_shape"],
  database:    ["grants_obrigatorios", "roles_separadas"],
  niche:       [],
  automation:  ["event_engine", "cascatas"],
  orchestration: ["routing_rules", "conflict_resolution"],
};

const BRAIN_BY_DOMAIN: Record<string, string> = {
  editor: "Editor", design: "Designer", marketing: "Marketing",
  business: "BusinessLogic", ui: "UI", database: "Database",
  niche: "NicheLibrary", automation: "Automations", orchestration: "ChiefBrain",
};

function parseIntent(prompt: string, domain: string): { facets: string[]; siblings: string[] } {
  const t = prompt.toLowerCase();
  const siblings = new Set<string>();
  siblings.add(BRAIN_BY_DOMAIN[domain] ?? "ChiefBrain");
  if (/(cor|color|fonte|font|imagem|texto|paleta|tema)/.test(t)) { siblings.add("Designer"); siblings.add("Editor"); }
  if (/(landing|hero|cta|copy|headline|depoimento|prova)/.test(t)) { siblings.add("Marketing"); siblings.add("UI"); }
  if (/(crud|entidade|kpi|dashboard|automa|estoque|financeiro)/.test(t)) { siblings.add("BusinessLogic"); siblings.add("Automations"); }
  if (/(saas|plataforma|sistema|app|aplicativo)/.test(t)) { siblings.add("UI"); siblings.add("Marketing"); }
  if (/(schema|tabela|migra|rls|policy|role)/.test(t)) { siblings.add("Database"); }
  if (/(nicho|vertical|clinica|restaurante|academia|petshop|salao|imobili)/.test(t)) { siblings.add("NicheLibrary"); }
  return { facets: INTENT_FACETS[domain] ?? [], siblings: [...siblings] };
}

// -------- Retrieval --------

function brainId(name: string) {
  return `brain_${name.toLowerCase().replace(/\s+/g, "_")}`;
}

const norm = (s: string) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function relevance(prompt: string, hay: string): number {
  if (!hay) return 0;
  const p = norm(prompt);
  const h = norm(hay);
  if (!p) return 0.3;
  let hits = 0, total = 0;
  for (const tok of p.split(/\s+/).filter((w) => w.length > 3)) {
    total++;
    if (h.includes(tok)) hits++;
  }
  return total ? hits / total : 0;
}

async function retrieveFromBrain(
  admin: Admin, brain: string, prompt: string,
): Promise<{
  blocks: Array<{ name: string; description?: string; payload?: unknown; quality?: number }>;
  templates: Array<{ name: string; body?: string; quality?: number }>;
  patterns: Array<{ signature: string; output?: string; quality?: number; keywords?: string[] }>;
  components: Array<{ name: string; body?: string; quality?: number }>;
}> {
  const id = brainId(brain);
  const [b, t, p, c] = await Promise.all([
    admin.from("nexora_brain_knowledge_blocks")
      .select("name, description, payload, quality")
      .eq("brain", id).eq("status", "active").limit(8),
    admin.from("nexora_brain_templates")
      .select("name, body, quality").eq("brain_name", brain).eq("active", true)
      .order("quality", { ascending: false }).limit(4),
    admin.from("nexora_brain_patterns")
      .select("signature, output, quality, keywords").eq("brain_name", brain).eq("active", true)
      .order("quality", { ascending: false }).limit(6),
    admin.from("nexora_brain_components")
      .select("name, body, quality").eq("brain_name", brain).eq("active", true)
      .order("quality", { ascending: false }).limit(6),
  ]);
  const blocks = (b.data ?? []).map((x: { name: string; description?: string; payload?: unknown; quality?: number }) => ({
    ...x,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    _score: relevance(prompt, `${x.name} ${x.description ?? ""} ${JSON.stringify(x.payload ?? {})}`),
  })).sort((a: { _score: number }, z: { _score: number }) => z._score - a._score);
  return {
    blocks,
    templates: t.data ?? [],
    patterns: (p.data ?? []).filter((x: { keywords?: string[] }) => {
      if (!x.keywords?.length) return true;
      return x.keywords.some((k) => norm(prompt).includes(norm(k)));
    }),
    components: c.data ?? [],
  };
}

// -------- Composição --------

function fillPlaceholders(text: string, ctx: Record<string, unknown>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    const v = ctx[k];
    return v == null ? "" : String(v);
  });
}

// -------- API principal --------

export async function inferAnswer(input: InferInput): Promise<InferResult> {
  const threshold = input.threshold ?? 0.7;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const admin: Admin = supabaseAdmin;
  const trace = `[nexora-core] brain=${input.brainName} domain=${input.domain}`;

  const { facets, siblings } = parseIntent(input.prompt, input.domain);
  console.info(`${trace} step=1 intent facets=${JSON.stringify(facets)}`);
  console.info(`${trace} step=2 siblings=${JSON.stringify(siblings)}`);

  // Auto-seed lazy (fire-and-forget dos irmãos, aguarda o principal).
  await ensureBrainSeeded(input.brainName);
  for (const s of siblings) if (s !== input.brainName) void ensureBrainSeeded(s);

  // Retrieval multi-cérebro.
  const perBrain = await Promise.all(siblings.map(async (b) => ({
    brain: b, r: await retrieveFromBrain(admin, b, input.prompt),
  })));

  // Contagens totais.
  const totals = { blocks: 0, templates: 0, patterns: 0, components: 0 };
  for (const { r } of perBrain) {
    totals.blocks += r.blocks.length;
    totals.templates += r.templates.length;
    totals.patterns += r.patterns.length;
    totals.components += r.components.length;
  }
  console.info(
    `${trace} step=3..6 blocks=${totals.blocks} patterns=${totals.patterns} templates=${totals.templates} components=${totals.components}`,
  );
  for (const { brain, r } of perBrain) {
    console.info(
      `${trace}   · ${brain}: b=${r.blocks.length} p=${r.patterns.length} t=${r.templates.length} c=${r.components.length}`,
    );
  }

  // Composição do texto: patterns (mais relevantes) → blocks → templates → components.
  const ctx = { ...(input.context ?? {}), objective: input.objective, prompt: input.prompt };
  const parts: string[] = [];
  const rawParts: string[] = [];
  const qualities: number[] = [];

  for (const { brain, r } of perBrain) {
    if (r.patterns.length) {
      for (const p of r.patterns.slice(0, 2)) {
        if (p.output) {
          rawParts.push(p.output);
          parts.push(fillPlaceholders(p.output, ctx));
          qualities.push(p.quality ?? 0.7);
        }
      }
    }
    if (r.blocks.length) {
      const top = r.blocks.slice(0, 3);
      const body = top.map((x: { name?: string; description?: string; payload?: unknown; quality?: number }) => {
        qualities.push(x.quality ?? 0.7);
        const desc = x.description ?? (x.payload && typeof x.payload === "object"
          ? JSON.stringify(x.payload) : "");
        return `[${brain}·${x.name}] ${desc}`;
      }).join("\n");
      if (body) { rawParts.push(body); parts.push(body); }
    }
    if (r.templates.length && parts.length < 6) {
      const tpl = r.templates[0];
      if (tpl.body) {
        rawParts.push(tpl.body);
        parts.push(fillPlaceholders(tpl.body, ctx));
        qualities.push(tpl.quality ?? 0.7);
      }
    }
    if (r.components.length && parts.length < 8) {
      const comp = r.components[0];
      if (comp.body) {
        rawParts.push(comp.body);
        parts.push(fillPlaceholders(comp.body, ctx));
        qualities.push(comp.quality ?? 0.7);
      }
    }
  }

  const beforeFill = rawParts.join("\n\n").trim();
  const afterFill = parts.join("\n\n").trim();
  console.info(`${trace} step=7 beforeFill.len=${beforeFill.length} afterFill.len=${afterFill.length}`);

  const text = afterFill || input.objective;
  console.info(`${trace} step=8 finalText.len=${text.length} preview=${text.slice(0, 120).replace(/\n/g, " ⏎ ")}`);

  if (!text) {
    const stage =
      siblings.length === 0 ? "intent_parsing:no_siblings"
      : totals.blocks + totals.patterns + totals.templates + totals.components === 0 ? "retrieval:no_knowledge"
      : parts.length === 0 ? "composition:no_parts"
      : "fill_placeholders:empty";
    throw new Error(
      `NEXORA_CORE_EMPTY_DETAILED stage=${stage} brain=${input.brainName} domain=${input.domain} ` +
      `siblings=${siblings.join(",")} blocks=${totals.blocks} patterns=${totals.patterns} ` +
      `templates=${totals.templates} components=${totals.components}`,
    );
  }

  // Confidence real: coverage + quality + coherence.
  const coveredFacets = facets.filter((facet) =>
    perBrain.some(({ r }) => r.blocks.some((b: { name?: string }) => b.name === facet)),
  ).length;
  const coverage = facets.length ? coveredFacets / facets.length : (totals.blocks > 0 ? 0.9 : 0.2);
  const quality = qualities.length ? qualities.reduce((a, b) => a + b, 0) / qualities.length : 0.5;
  // Coerência: contribuidores efetivos vs total consultado.
  const contributing = perBrain.filter(({ r }) =>
    r.blocks.length + r.templates.length + r.patterns.length + r.components.length > 0,
  ).length;
  const coherence = siblings.length ? contributing / siblings.length : 1;

  const confidence = Math.min(1, 0.5 * coverage + 0.3 * quality + 0.2 * coherence);
  const passed = confidence >= threshold;

  return {
    text,
    confidence,
    used: {
      brains: siblings,
      blocks: totals.blocks,
      templates: totals.templates,
      patterns: totals.patterns,
      components: totals.components,
    },
    facets,
    passed,
  };
}
