/**
 * Carrega referências de design ativas do banco para influenciar o Blueprint.
 * Nunca usadas como template — apenas como diretrizes (paleta, tokens, regras).
 */
type DesignRef = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  image_url: string;
  tags: string[] | null;
  style_tokens: Record<string, unknown> | null;
  layout_tokens: Record<string, unknown> | null;
  component_tokens: Record<string, unknown> | null;
  color_palette: Record<string, unknown> | null;
  typography: Record<string, unknown> | null;
  spacing_rules: Record<string, unknown> | null;
  animation_rules: Record<string, unknown> | null;
  preferred_categories: string[] | null;
  priority: number;
  weight: number;
  quality_score: number;
};

export async function loadActiveDesignReferences(category?: string): Promise<DesignRef[]> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [refsRes, officialRes] = await Promise.all([
      supabaseAdmin
        .from("design_references")
        .select("*")
        .eq("is_active", true)
        .order("priority", { ascending: false })
        .limit(3),
      supabaseAdmin
        .from("nexora_design_system_official")
        .select("archetype,label,tokens,reference_image_url,priority")
        .eq("is_active", true),
    ]);

    // Tokens oficiais da Nexora viram REFERÊNCIAS de prioridade máxima.
    // Sempre injeta o "global" + o arquétipo da categoria (se houver).
    const official = (officialRes.data ?? []) as Array<{
      archetype: string; label: string; tokens: Record<string, unknown>;
      reference_image_url: string | null; priority: number;
    }>;
    const wanted = new Set(["global", (category || "").toLowerCase()]);
    const officialAsRefs: DesignRef[] = official
      .filter((o) => wanted.has(o.archetype))
      .map((o) => ({
        id: `nx-official-${o.archetype}`,
        name: `NEXORA OFICIAL — ${o.label}`,
        description: "Design System Oficial da Nexora (prioridade máxima sobre qualquer template).",
        category: o.archetype === "global" ? null : o.archetype,
        image_url: o.reference_image_url ?? "",
        tags: ["nexora-official", o.archetype],
        style_tokens: o.tokens as Record<string, unknown>,
        layout_tokens: (o.tokens as { layout?: Record<string, unknown> }).layout ?? null,
        component_tokens: (o.tokens as { components?: Record<string, unknown> }).components ?? null,
        color_palette: {
          primary: (o.tokens as { primary?: string }).primary ?? null,
          accent: (o.tokens as { accent?: string }).accent ?? null,
          surface: (o.tokens as { surface?: string }).surface ?? null,
        },
        typography: (o.tokens as { font?: Record<string, unknown> }).font ?? null,
        spacing_rules: (o.tokens as { grid?: Record<string, unknown> }).grid ?? null,
        animation_rules: (o.tokens as { motion?: Record<string, unknown> }).motion ?? null,
        preferred_categories: o.archetype === "global" ? null : [o.archetype],
        priority: 10000 + (o.priority ?? 0),
        weight: 100,
        quality_score: 100,
      }));

    if (refsRes.error && !officialAsRefs.length) return [];
    const rows = [...officialAsRefs, ...((refsRes.data ?? []) as unknown as DesignRef[])];
    if (!category) return rows;
    return rows.sort((a, b) => {
      const ap = (a.priority ?? 0) + (a.preferred_categories?.includes(category) ? 1 : 0);
      const bp = (b.priority ?? 0) + (b.preferred_categories?.includes(category) ? 1 : 0);
      return bp - ap;
    });

  } catch (err) {
    console.warn("[design-references] falha ao carregar:", (err as Error).message);
    return [];
  }
}

export function designReferencesToDirective(refs: DesignRef[], category?: string): string {
  if (!refs.length) return "";
  const hasOfficial = refs.some((r) => r.tags?.includes("nexora-official"));
  const lines: string[] = [
    hasOfficial
      ? "DESIGN SYSTEM OFICIAL DA NEXORA — prioridade MÁXIMA. Sobrepõe qualquer template, fallback ou motor local."
      : "REFERÊNCIAS DE DESIGN (use como diretriz de qualidade — NUNCA copie literalmente).",
    `Aplicar a tokens/arquétipo da categoria solicitada${category ? ` (${category})` : ""}.`,
    "Identidade visual permanece CONSISTENTE entre projetos; arquitetura/funcionalidades NUNCA. Cada projeto é único.",
    "PROIBIDO: placeholders, áreas vazias, mensagens como 'Configure esta página' ou 'Crie sua primeira seção', templates idênticos entre projetos diferentes, dashboards genéricos em landing/ecommerce/marketplace.",
    "OBRIGATÓRIO: glassmorphism sutil, cards radius 22px, sidebar com ícone+label e item ativo em pill com glow, KPIs com valor+delta+sparkline, headlines com gradiente em dark, dados mock plausíveis (nunca vazio).",
  ];
  for (const r of refs) {
    const tag = r.tags?.includes("nexora-official") ? " ★OFICIAL" : "";
    lines.push(`\n— ${r.name}${tag} (peso ${r.weight}, score ${r.quality_score})`);
    if (r.description) lines.push(`  · Contexto: ${r.description}`);
    if (r.color_palette) lines.push(`  · Paleta: ${JSON.stringify(r.color_palette)}`);
    if (r.typography) lines.push(`  · Tipografia: ${JSON.stringify(r.typography)}`);
    if (r.layout_tokens) lines.push(`  · Layout: ${JSON.stringify(r.layout_tokens)}`);
    if (r.component_tokens) lines.push(`  · Componentes: ${JSON.stringify(r.component_tokens)}`);
    if (r.spacing_rules) lines.push(`  · Espaçamento: ${JSON.stringify(r.spacing_rules)}`);
    if (r.animation_rules) lines.push(`  · Animação: ${JSON.stringify(r.animation_rules)}`);
    if (r.style_tokens) lines.push(`  · Estilo: ${JSON.stringify(r.style_tokens)}`);
    if (r.tags?.length) lines.push(`  · Tags: ${r.tags.join(", ")}`);
  }
  lines.push(
    "\nRegras: adapte os tokens ao nicho mantendo identidade premium. Nunca reproduza a referência literalmente.",
    "VALIDAÇÃO FINAL: se alguma tela ficar incompleta, sem dados, ou repetir layout de outro projeto, RECONSTRUA antes de entregar.",
  );

  return lines.join("\n");
}
