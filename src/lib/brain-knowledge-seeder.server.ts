/**
 * Nexora — Brain Knowledge Seeder.
 *
 * Popula os cérebros da Nexora a partir de fontes internas já existentes
 * (Niche Library, Business Logic, Blueprints, UI Composer, Testimonials).
 * 100% idempotente: usa upsert por (brain, name).
 *
 * Não depende de nenhum provedor externo.
 */

import { NICHE_LIBRARY } from "@/lib/niche-library.server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

/** Cérebros canônicos da Nexora. */
export const CANONICAL_BRAINS = [
  { name: "ChiefBrain",     flow: "orchestration", purpose: "Roteia a intenção do usuário para cérebros especializados." },
  { name: "Editor",         flow: "editor",        purpose: "Aplica edições atômicas (visuais, estruturais, dados)." },
  { name: "Designer",       flow: "design",        purpose: "Compõe UI, tipografia, cor, hierarquia e acabamento." },
  { name: "Marketing",      flow: "marketing",     purpose: "Copy, headlines, CTAs e prova social por nicho." },
  { name: "BusinessLogic",  flow: "business",      purpose: "CRUDs, entidades, KPIs, automações e regras." },
  { name: "UI",             flow: "ui",            purpose: "Blueprint de páginas, seções, camadas Marketing/Auth/Product." },
  { name: "Database",       flow: "database",      purpose: "Schemas, RLS, migrações e integridade de dados." },
  { name: "NicheLibrary",   flow: "niche",         purpose: "Conhecimento profundo por vertical (saúde, restaurante, etc.)." },
  { name: "Automations",    flow: "automation",    purpose: "Event Engine, cascatas estoque→financeiro, cron e webhooks." },
] as const;

interface SeedStats {
  brains: number;
  blocks: number;
  templates: number;
  patterns: number;
  components: number;
  skipped: number;
}

async function upsertBlock(
  admin: Admin,
  brain: string,
  name: string,
  category: string,
  description: string,
  payload: Record<string, unknown>,
  quality = 0.85,
): Promise<"inserted" | "skipped"> {
  const { data: exists } = await admin
    .from("nexora_brain_knowledge_blocks")
    .select("id")
    .eq("brain", brain)
    .eq("name", name)
    .limit(1)
    .maybeSingle();
  if (exists) return "skipped";
  await admin.from("nexora_brain_knowledge_blocks").insert({
    brain, name, category, description, payload, quality, status: "active", version: 1,
  });
  return "inserted";
}

async function upsertTemplate(
  admin: Admin, brainName: string, name: string, body: string, quality = 0.85,
): Promise<"inserted" | "skipped"> {
  const { data: exists } = await admin
    .from("nexora_brain_templates").select("id")
    .eq("brain_name", brainName).eq("name", name).limit(1).maybeSingle();
  if (exists) return "skipped";
  await admin.from("nexora_brain_templates").insert({
    brain_name: brainName, name, body, quality, active: true,
  });
  return "inserted";
}

async function upsertPattern(
  admin: Admin, brainName: string, signature: string, output: string,
  keywords: string[], quality = 0.85,
): Promise<"inserted" | "skipped"> {
  const { data: exists } = await admin
    .from("nexora_brain_patterns").select("id")
    .eq("brain_name", brainName).eq("signature", signature).limit(1).maybeSingle();
  if (exists) return "skipped";
  await admin.from("nexora_brain_patterns").insert({
    brain_name: brainName, signature, output, keywords, quality, active: true, version: 1,
  });
  return "inserted";
}

async function upsertComponent(
  admin: Admin, brainName: string, name: string, category: string, body: string,
  keywords: string[], quality = 0.85,
): Promise<"inserted" | "skipped"> {
  const { data: exists } = await admin
    .from("nexora_brain_components").select("id")
    .eq("brain_name", brainName).eq("name", name).limit(1).maybeSingle();
  if (exists) return "skipped";
  await admin.from("nexora_brain_components").insert({
    brain_name: brainName, name, category, body, keywords, quality,
    active: true, version: 1, confidence: quality, score: quality,
  });
  return "inserted";
}

async function ensureBrainRegistry(admin: Admin): Promise<void> {
  for (const b of CANONICAL_BRAINS) {
    const { data: exists } = await admin
      .from("nexora_brain_registry").select("id")
      .eq("brain_name", b.name).eq("flow", b.flow).limit(1).maybeSingle();
    if (!exists) {
      await admin.from("nexora_brain_registry").insert({
        brain_name: b.name, flow: b.flow, purpose: b.purpose, active: true,
      });
    }
  }
}

/**
 * Executa o seed completo. Idempotente: safe rodar N vezes.
 * Se `only` é passado, popula apenas aquele cérebro.
 */
export async function seedBrainKnowledge(only?: string): Promise<SeedStats> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const admin: Admin = supabaseAdmin;
  const stats: SeedStats = { brains: 0, blocks: 0, templates: 0, patterns: 0, components: 0, skipped: 0 };

  await ensureBrainRegistry(admin);
  stats.brains = CANONICAL_BRAINS.length;

  const shouldRun = (b: string) => !only || only === b;
  const bump = (kind: keyof SeedStats, r: "inserted" | "skipped") => {
    if (r === "inserted") stats[kind]++; else stats.skipped++;
  };

  // === NicheLibrary — um knowledge_block por nicho ===
  if (shouldRun("NicheLibrary")) {
    for (const pack of NICHE_LIBRARY) {
      const r = await upsertBlock(admin, "brain_nichelibrary", pack.key,
        pack.category ?? "generic",
        `Vertical ${pack.name}: entidades, módulos, KPIs e copy contextual.`,
        {
          key: pack.key, name: pack.name, category: pack.category,
          entities: pack.entities, modules: pack.modules, kpis: pack.kpis,
          keywords: (pack as { keywords?: string[] }).keywords ?? [],
          landing: (pack as { landing?: unknown }).landing,
        }, 0.95);
      bump("blocks", r);

      // Pattern: prompt do nicho → módulos sugeridos
      const kws = ((pack as { keywords?: string[] }).keywords ?? [pack.name.toLowerCase()])
        .map((k) => k.toLowerCase());
      const pr = await upsertPattern(admin, "NicheLibrary",
        `niche:${pack.key}`,
        `Nicho ${pack.name} → módulos: ${pack.modules.join(", ")}. KPIs: ${pack.kpis.join(", ")}.`,
        kws, 0.92);
      bump("patterns", pr);
    }
  }

  // === BusinessLogic — regras universais + inferência de entidades ===
  if (shouldRun("BusinessLogic")) {
    const rules = [
      { name: "crud_universal", desc: "Toda entidade tem CRUD: listar, criar, editar, excluir, buscar." },
      { name: "cascade_estoque_financeiro", desc: "Pedido baixa estoque e registra receita no financeiro (event-engine)." },
      { name: "kpis_por_entidade", desc: "Cada entidade principal expõe pelo menos 1 KPI no dashboard." },
      { name: "auditoria", desc: "Toda alteração gera evento em saas_events com actor+diff." },
      { name: "isolamento_por_user", desc: "RLS por auth.uid() é obrigatório em todo módulo de negócio." },
    ];
    for (const r of rules) {
      const res = await upsertBlock(admin, "brain_businesslogic", r.name,
        "business", r.desc, { rule: r.name }, 0.95);
      bump("blocks", res);
    }
    const tp = await upsertTemplate(admin, "BusinessLogic", "crud_template",
      "CRUD padrão: hooks listar/salvar/deletar, form com validação zod, RLS por user_id, evento em saas_events.", 0.9);
    bump("templates", tp);
  }

  // === Marketing — headlines, CTAs, prova social ===
  if (shouldRun("Marketing")) {
    const marketingBlocks = [
      { name: "landing_3_layers", desc: "SaaS = Marketing → Auth → Product. Landing pública primeiro." },
      { name: "cta_saas", desc: "CTA principal: 'Criar conta grátis'. CTA secundário: 'Entrar na conta'." },
      { name: "cta_local", desc: "Serviços locais: Orçamento / WhatsApp / Agendar." },
      { name: "cta_produto", desc: "Produtos: Comprar / Ver produto / Adicionar ao carrinho." },
      { name: "prova_social", desc: "6-12 depoimentos contextuais por nicho: foto realista, nome, cargo, avaliação, tempo de uso." },
      { name: "faq_accordion", desc: "FAQ com accordion single-open, animação suave, seta de expansão." },
    ];
    for (const b of marketingBlocks) {
      const res = await upsertBlock(admin, "brain_marketing", b.name, "landing", b.desc, {}, 0.9);
      bump("blocks", res);
    }
    const p = await upsertPattern(admin, "Marketing", "prompt:saas",
      "SaaS detectado → landing pública com Hero, Benefícios, Prova Social, Como Funciona, Preços, FAQ, CTA final.",
      ["saas", "plataforma", "sistema", "criar conta"], 0.92);
    bump("patterns", p);
  }

  // === UI — camadas obrigatórias ===
  if (shouldRun("UI")) {
    const uiBlocks = [
      { name: "layer_marketing", desc: "Camada Marketing (Landing) = ordem 0. Rota /." },
      { name: "layer_auth", desc: "Camada Auth = ordem 1. Rotas /login, /signup, /recovery." },
      { name: "layer_product", desc: "Camada Product = ordem 2. Rotas /dashboard e módulos." },
      { name: "hero_shape", desc: "Hero: headline forte + subheadline + CTA principal + imagem contextual." },
      { name: "section_aliases", desc: "how-it-works, features, testimonials, faq, pricing, cta são reconhecidas por similaridade." },
    ];
    for (const b of uiBlocks) {
      const res = await upsertBlock(admin, "brain_ui", b.name, "ui", b.desc, {}, 0.9);
      bump("blocks", res);
    }
  }

  // === Designer — sistema de tokens ===
  if (shouldRun("Designer")) {
    const dBlocks = [
      { name: "design_tokens", desc: "Cores/gradientes/sombras são tokens semânticos em index.css. Nunca hardcode." },
      { name: "quality_reference", desc: "Referência visual serve como teto de qualidade, nunca para copiar layout." },
      { name: "responsive_first", desc: "Mobile-first. Swipe premium com Pointer Events." },
    ];
    for (const b of dBlocks) {
      const res = await upsertBlock(admin, "brain_designer", b.name, "design", b.desc, {}, 0.9);
      bump("blocks", res);
    }
  }

  // === Editor — intenções e patches ===
  if (shouldRun("Editor")) {
    const eBlocks = [
      { name: "intent_visual", desc: "Mudanças visuais (cor, texto, imagem, fonte) → auto-apply." },
      { name: "intent_structure", desc: "Mudanças estruturais (seções, ordem, componentes) → auto-apply." },
      { name: "intent_data", desc: "Mudanças em dados/regras/schema → exigem confirmação do usuário." },
      { name: "patch_shape", desc: "Patch = JSON diff em dot-notation: set/unset/push/splice atômicos." },
    ];
    for (const b of eBlocks) {
      const res = await upsertBlock(admin, "brain_editor", b.name, "editor", b.desc, {}, 0.92);
      bump("blocks", res);
    }
    const p = await upsertPattern(admin, "Editor", "prompt:mudar_cor",
      "Comando de cor → patch set em spec.theme.colors.*", ["cor", "color", "tema", "paleta"], 0.9);
    bump("patterns", p);
  }

  // === Database ===
  if (shouldRun("Database")) {
    const dbBlocks = [
      { name: "grants_obrigatorios", desc: "Toda tabela public precisa de GRANT + RLS + policy." },
      { name: "roles_separadas", desc: "Roles em tabela user_roles, nunca em profiles. has_role() security definer." },
      { name: "auth_user_fk_proibido", desc: "Nunca FK direto para auth.users. Use profiles." },
    ];
    for (const b of dbBlocks) {
      const res = await upsertBlock(admin, "brain_database", b.name, "database", b.desc, {}, 0.95);
      bump("blocks", res);
    }
  }

  // === Automations ===
  if (shouldRun("Automations")) {
    const aBlocks = [
      { name: "event_engine", desc: "saveRecord/deleteRecord disparam eventos canônicos: adjust_stock, record_finance." },
      { name: "persistencia_eventos", desc: "Eventos persistem em saas_events para auditoria e replay." },
      { name: "cascatas", desc: "Pedido → Estoque → Financeiro é a cascata padrão." },
    ];
    for (const b of aBlocks) {
      const res = await upsertBlock(admin, "brain_automations", b.name, "automation", b.desc, {}, 0.92);
      bump("blocks", res);
    }
  }

  // === ChiefBrain — roteamento ===
  if (shouldRun("ChiefBrain")) {
    const cBlocks = [
      { name: "routing_rules", desc: "Intent visual→Designer+UI. Intent dados→BusinessLogic+Database. Intent copy→Marketing." },
      { name: "conflict_resolution", desc: "Conflitos entre cérebros: maior quality*confidence vence. Empate: merge por seção." },
    ];
    for (const b of cBlocks) {
      const res = await upsertBlock(admin, "brain_chiefbrain", b.name, "routing", b.desc, {}, 0.9);
      bump("blocks", res);
    }
  }

  return stats;
}

/**
 * Auto-seed lazy: verifica se um cérebro tem ativos; se não, popula-o.
 * Cache em memória para não bater no Supabase a cada chamada.
 */
const seededMemo = new Set<string>();
export async function ensureBrainSeeded(brainName: string): Promise<void> {
  if (seededMemo.has(brainName)) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("nexora_brain_knowledge_blocks")
      .select("id", { count: "exact", head: true })
      .eq("brain", `brain_${brainName.toLowerCase().replace(/\s+/g, "_")}`);
    if ((count ?? 0) === 0) {
      await seedBrainKnowledge(brainName);
    }
    seededMemo.add(brainName);
  } catch (e) {
    console.warn("[brain-seeder] ensureBrainSeeded failed", (e as Error).message);
  }
}
