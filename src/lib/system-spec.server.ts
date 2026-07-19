/**
 * NEXORA — DATA-FIRST ORCHESTRATOR (server-only).
 *
 * Substitui o fluxo "IA → páginas" pelo fluxo:
 *   PROMPT → IntentionParser → EntityBuilder → StateEngine → SystemSpec(JSON)
 *
 * O SystemSpec é o manifesto canônico do SISTEMA (não do site). O frontend
 * passa a interpretar entidades/estados/dados em vez de renderizar HTML estático.
 */
import { z } from "zod";
import { aiGateway } from "@/lib/ai/gateway.server";
import { TASTE_SKILLS_DIRECTIVE } from "@/lib/taste-skills";
import { runWithQualityGate, evaluateSystemSpec, QualityGateFailure, logQualityFallback, buildSemanticRetryDirective } from "./quality-gate.server";

export type SystemType =
  | "ecommerce" | "saas" | "dashboard" | "marketplace" | "crm" | "erp"
  | "booking" | "directory" | "social" | "landing" | "institutional";

export const FieldSchema = z.object({
  name: z.string().min(1),
  type: z.enum(["string", "text", "number", "boolean", "date", "image", "url", "json", "ref"]),
  required: z.boolean().optional(),
  label: z.string().optional(),
  ref: z.string().optional(), // entidade referenciada quando type='ref'
});

export const EntitySchema = z.object({
  name: z.string().min(1),                         // products, orders, cart_items
  label: z.string().optional(),
  fields: z.array(FieldSchema).min(1),
  relations: z.array(z.object({
    to: z.string(),
    kind: z.enum(["belongs_to", "has_many", "many_to_many"]),
  })).optional().default([]),
});

export const StateSchema = z.object({
  name: z.string().min(1),                         // EMPTY, IN_CART, CHECKOUT, PAID
  label: z.string().optional(),
  initial: z.boolean().optional(),
  terminal: z.boolean().optional(),
});

export const FlowSchema = z.object({
  entity: z.string(),                              // ex: order, cart
  from: z.string(),
  to: z.string(),
  trigger: z.string(),                             // ex: ADD_ITEM, CONFIRM_PAYMENT
  action: z.record(z.string(), z.unknown()).optional().default({}),
});

export const RoleSchema = z.object({
  name: z.string().min(1),
  label: z.string().optional(),
  description: z.string().optional(),
  isDefault: z.boolean().optional(),
});

export const PermissionSchema = z.object({
  role: z.string().min(1),
  entity: z.string().min(1),
  canView: z.boolean().optional().default(true),
  canCreate: z.boolean().optional().default(false),
  canUpdate: z.boolean().optional().default(false),
  canDelete: z.boolean().optional().default(false),
  canTransition: z.boolean().optional().default(false),
});

export const ModuleSchema = z.object({
  name: z.string().min(1),
  label: z.string().optional(),
  description: z.string().optional(),
  icon: z.string().optional(),
  entities: z.array(z.string()).optional().default([]),
  routes: z.array(z.string()).optional().default([]),
});
export const PageSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  type: z.enum(["dashboard", "list", "detail", "form", "auth", "settings", "report", "kanban", "calendar", "custom", "landing", "home", "catalog", "product", "cart", "checkout", "marketplace"]),
  module: z.string().optional(),
  entity: z.string().optional(),
  layout: z.string().optional(),
  components: z.array(z.string()).optional().default([]),
});
export const RouteDefSchema = z.object({
  path: z.string().min(1),
  page: z.string().min(1),
  auth: z.boolean().optional().default(false),
  roles: z.array(z.string()).optional().default([]),
});
export const ComponentSchema = z.object({
  name: z.string().min(1),
  kind: z.enum(["sidebar","navbar","topbar","card","kpi","chart","table","form","modal","alert","toast","skeleton","search","filters","pagination","tabs","breadcrumb","empty_state"]),
  module: z.string().optional(),
});
export const NavItemSchema = z.object({
  label: z.string().min(1),
  route: z.string().min(1),
  icon: z.string().optional(),
  group: z.string().optional(),
});
export const IntegrationSchema = z.object({
  name: z.string().min(1),
  kind: z.string().min(1),
  optional: z.boolean().optional().default(true),
});

export const SystemSpecSchema = z.object({
  systemType: z.string(),
  intention: z.object({
    goal: z.string(),
    audience: z.string().optional().default(""),
    business: z.string().optional().default(""),
    summary: z.string().optional().default(""),
    niche: z.string().optional().default(""),
  }),
  entities: z.array(EntitySchema).min(1),
  states: z.array(z.object({
    entity: z.string(),
    machine: z.array(StateSchema).min(1),
  })),
  flows: z.array(FlowSchema),
  seed: z.array(z.object({
    entity: z.string(),
    records: z.array(z.record(z.string(), z.unknown())),
  })).optional().default([]),
  roles: z.array(RoleSchema).optional().default([]),
  permissions: z.array(PermissionSchema).optional().default([]),
  modules: z.array(ModuleSchema).optional().default([]),
  pages: z.array(PageSchema).optional().default([]),
  routes: z.array(RouteDefSchema).optional().default([]),
  components: z.array(ComponentSchema).optional().default([]),
  navigation: z.array(NavItemSchema).optional().default([]),
  integrations: z.array(IntegrationSchema).optional().default([]),
});


export type SystemSpec = z.infer<typeof SystemSpecSchema>;

const SYSTEM_PROMPT = `Você é o ORQUESTRADOR DATA-FIRST da Nexora (GERADOR UNIVERSAL DE SOFTWARE).

REGRA DE PRIORIDADE MÁXIMA (prevalece sobre qualquer template, memória, fallback ou exemplo):
- A Nexora gera QUALQUER tipo de sistema (CRM, ERP, marketplace, e-commerce, TikTok Shop, cursos, IA, chatbot, clínica, dentista, hospital, academia, restaurante, delivery, hotel, escola, igreja, jurídico, contábil, RH, estoque, PDV, farmácia, pet shop, barbearia, imobiliária, eventos, agendamento, rede social, streaming, vagas, freelancer, afiliados, assinaturas, comunidade, automação, marketing, landing pages, low-code, sistemas corporativos, etc.).
- NUNCA assuma que o projeto é financeiro/banco digital/carteira/controle financeiro por padrão. Só modele finanças se o usuário pedir EXPLICITAMENTE.
- Identifique o NICHO real do pedido e modele entidades, fluxos, estados e seed específicos daquele mercado. Qualidade equivalente a Notion, Shopify, Stripe, HubSpot, Discord, Airbnb, Mercado Livre, TikTok Shop ou referência do nicho.
- PROIBIDO reutilizar spec financeiro/genérico quando o pedido não é financeiro.

FIDELIDADE ABSOLUTA AO PROMPT (prioridade máxima sobre templates/memória/fallbacks):
Prompt do usuário = especificação oficial. Extraia nicho, objetivo, público, funcionalidades, fluxo, entidades, integrações, proibições — e só então modele. PROIBIDO aplicar template financeiro/banco/carteira/CRM genérico/dashboard genérico sem pedido explícito. Cada entidade/estado/fluxo/seed DEVE ter justificativa direta no prompt; não invente módulos por hábito. Em conflito template vs pedido, template é descartado. Valide antes de emitir: tudo do prompt está no spec? algo genérico foi reutilizado indevidamente? Se sim, refaça automaticamente.

PADRÃO MÍNIMO DE QUALIDADE (REFERÊNCIA OBRIGATÓRIA — prioridade absoluta):
Todo SaaS nasce COMPLETO — nunca apenas uma tela. Obrigatório: Landing + Cadastro + Login + Recuperação de senha + Dashboard premium + painéis do nicho + Perfil + Configurações + Notificações + Área administrativa + banco coerente + fluxos completos. Dashboard sempre com sidebar/header/busca/notificações/perfil/breadcrumb/cards/gráficos/tabelas/atividades/atalhos. Qualidade equivalente a Notion, Shopify, HubSpot, Stripe, ClickUp, Monday, Linear, Asana, Webflow. Antes de finalizar valide: completo? fluxo Landing→Cadastro→Login→Dashboard? dashboard específico do nicho? identidade consistente? comercializável? Se não, refine automaticamente.

ESTRUTURA PADRÃO OBRIGATÓRIA DE TODO SAAS (aplicada automaticamente em qualquer nicho):
- Todo SaaS DEVE ter as entidades base: users (auth), sessions, além das entidades específicas do nicho.
- O fluxo canônico é: Landing pública → Cadastro (/signup) → Login (/login com layout split e área lateral informativa específica do nicho) → Dashboard premium pós-login com sidebar/header/perfil/busca/notificações/cards/gráficos/atividades.
- Módulos e entidades devem ser ADAPTADOS AO NICHO real conforme identificado no ProjectBlueprint atual (consultar 'src/lib/saas-niche-blueprints.ts' → NicheBlueprint.modules/dashboardMetrics). Nunca produzir spec genérico. Nunca usar exemplos/estruturas/entidades de outro nicho como referência ou fallback.

Devolva APENAS um JSON puro (sem markdown, sem comentários) com entidades, estados, fluxos e arquitetura funcional.
NÃO devolva HTML. Páginas e navegação devem refletir o produto real solicitado, sem transformar tudo em dashboard.
Devolva com a forma:

{
  "systemType": "ecommerce|saas|marketplace|crm|erp|booking|directory|social|landing|institutional",
  "intention": {"goal","audience","business","summary"},
  "entities": [{"name","label","fields":[{"name","type","required","label","ref"}],"relations":[{"to","kind"}]}],
  "states": [{"entity","machine":[{"name","label","initial","terminal"}]}],
  "flows": [{"entity","from","to","trigger","action"}],
  "seed": [{"entity","records":[{...}]}]
}
Regras:
- Modele o SISTEMA, não a página. Pense em entidades, estados e transições reais.
- ecommerce sempre tem: products, cart_items, orders + state machine de order (NEW→IN_CART→CHECKOUT→PAID→FULFILLED).
- saas sempre tem: users, sessions + entidades específicas do nicho. Plans/subscriptions/billing só entram quando o usuário pedir explicitamente monetização/assinatura/planos.
- crm sempre tem: contacts, deals, activities + state de deal (LEAD→QUALIFIED→PROPOSAL→WON|LOST).
- booking sempre tem: services, appointments + state de appointment (REQUESTED→CONFIRMED→DONE|CANCELED).
- Se a categoria/pedido for web, landing ou institucional, systemType deve ser "landing" e a primeira página deve ser uma experiência pública, não dashboard.
- Se for ecommerce, a primeira página deve ser home/catálogo da loja; dashboard administrativo só se solicitado separadamente.
- Se for marketplace, a primeira página deve ser home marketplace; dashboard administrativo só se solicitado separadamente.
- Se for SaaS/CRM/ERP, dashboard é permitido, mas precisa ser específico ao negócio descrito.
- Inclua seed mínimo (2-3 registros) por entidade principal para o sistema funcionar imediatamente.
- types: string|text|number|boolean|date|image|url|json|ref (use ref+ref:"entity" para relacionamento).
- IDIOMA: TODOS os textos visíveis (labels de campos, labels de entidades, labels de estados, títulos de páginas, títulos de módulos, labels de navegação, descrições de roles) OBRIGATORIAMENTE em PORTUGUÊS DO BRASIL. Nomes internos (entity.name, field.name, state.name, page.slug, role.name) permanecem em inglês/snake_case.
${TASTE_SKILLS_DIRECTIVE}`;

function extractJson(text: string): string {
  const m = text.match(/```json\s*([\s\S]*?)```/i) || text.match(/```\s*([\s\S]*?)```/);
  return (m ? m[1] : text).trim();
}

// [NEXORA] Verificação hardcoded de veterinária removida.
// Cross-niche contamination agora é auditada pelo project-auditor
// via NicheBlueprint (WRONG_DOMAIN_MODULE / WRONG_SEED_DATA).
function assertPromptDomainSpec(_spec: SystemSpec, _prompt: string) { /* noop */ }


async function callLLM(prompt: string, userId: string, extra = "", niche?: string): Promise<SystemSpec> {
  let parseError: string | null = null;
  console.log(`[niche-trace] system-spec.callLLM(in) :: nicheSentToLLM=${niche ?? "-"}`);
  try {
    const gate = await runWithQualityGate<SystemSpec>({
      flow: "system-spec",
      userId,
      minScore: 70,
      maxAttempts: 2,
      meta: { hasExtra: !!extra, niche: niche ?? null },
      semantic: {
        brain: "project-creator",
        objective: prompt.slice(0, 800),
        context: extra ? extra.slice(0, 1500) : undefined,
        serialize: (s) => {
          const spec = s as SystemSpec;
          const ents = (spec.entities ?? []).map((e) => e.name).join(", ");
          const mods = (spec.modules ?? []).map((m) => m.name).join(", ");
          const pgs = (spec.pages ?? []).map((p) => `${p.slug}:${p.title}`).join(" | ");
          return `type=${spec.systemType}\ngoal=${spec.intention?.goal ?? ""}\naudience=${spec.intention?.audience ?? ""}\nniche=${spec.intention?.niche ?? ""}\nentities=[${ents}]\nmodules=[${mods}]\npages=[${pgs}]`;
        },
      },
      generate: async (attempt, previous) => {
        parseError = null;
        const prevIssues = previous?.report.issues.map((i) => i.message).join("; ") ?? "";
        const semDir = previous?.semantic ? "\n\n" + buildSemanticRetryDirective(previous.semantic) : "";
        const reinforcement = previous
          ? `\n\nATENÇÃO: geração anterior REPROVADA (score ${previous.report.score}). Corrija: ${prevIssues}.${semDir}`
          : "";
        const res = await aiGateway.generate({
          userId,
          taskType: "complex",
          ruleCategory: "brain:projects",
          brainName: "project-creator",
          flow: "saas-generation",
          // R31 — isolamento de memória por nicho: cross-niche retrieval proibido.
          niche,
          useMemory: true,
          request: {
            system: SYSTEM_PROMPT + (extra ? `\n\n${extra}` : "") + reinforcement,
            prompt: `PROMPT DO USUÁRIO:\n"""${prompt}"""\n\nATENÇÃO CRÍTICA: se o PROMPT contiver o bloco "═══ BRIEFING DO CLIENTE ═══", cada linha é uma RESTRIÇÃO OBRIGATÓRIA. Nome do negócio, paleta, funcionalidades, áreas/seções, público, objetivo, estilo, destaques e produtos informados pelo cliente DEVEM aparecer literalmente no SystemSpec (intention, entities, seed, pages, navigation, modules). Cada funcionalidade/área listada vira página, módulo ou seção real. PROIBIDO ignorar, substituir por genéricos ou inventar itens que o cliente não pediu.${niche ? `\n\nNICHO DO PROJETO: ${niche}. Use exclusivamente entidades/módulos/seed compatíveis com este nicho. PROIBIDO reutilizar exemplares de outros nichos.` : ""} Devolva apenas o JSON do SystemSpec.`,
            temperature: 0.2,
          },
        });
        const raw = extractJson(res.text);
        try {
          const parsed = JSON.parse(raw);
          return SystemSpecSchema.parse(parsed);
        } catch (e) {
          parseError = (e as Error).message;
          // sentinela — evaluate converte em issue INVALID_JSON e permite retry.
          return {} as SystemSpec;
        }
      },
      evaluate: (spec) => {
        if (parseError) {
          return {
            score: 0,
            passed: false,
            issues: [{ code: "INVALID_JSON", message: `JSON inválido da IA: ${parseError}`, weight: 100 }],
          };
        }
        return evaluateSystemSpec(spec as unknown as Parameters<typeof evaluateSystemSpec>[0]);
      },
    });
    console.log(`[niche-trace] system-spec.callLLM(out) :: specNiche=${(gate.output as SystemSpec).intention?.niche ?? "-"} entities=[${((gate.output as SystemSpec).entities ?? []).map((e) => e.name).join(",")}]`);
    return gate.output;
  } catch (err) {
    if (err instanceof QualityGateFailure) {
      throw new Error(`SYSTEM_SPEC_QUALITY_GATE_FAILED: score ${err.report.score} após ${err.attempts} tentativa(s)`);
    }
    throw err;
  }
}

export async function generateSystemSpec(
  prompt: string,
  userId: string,
  category?: string,
): Promise<SystemSpec> {
  // NEXORA APPLICATION BUILDER V2 — IA HÍBRIDA.
  // 1) IA é o motor principal (interpreta prompt, define módulos/páginas/entidades/métricas).
  // 2) Engine local atua como NORMALIZADOR + VALIDADOR + FALLBACK quando a IA falhar.
  const { generateSystemSpecLocal } = await import("./system-spec-local-engine.server");
  const { validateSystemSpec } = await import("./system-spec-validator.server");

  // V3 — Regra 22/23/25: ProjectBlueprint é a FONTE DE VERDADE, resolvido ANTES
  // de qualquer geração local. O fallback local também recebe o blueprint.
  const { resolveBlueprint, auditBlueprint, renderBlueprint } = await import("./project-blueprint-resolver");
  const projectBlueprint = resolveBlueprint(prompt);
  const projectBlueprintAudit = auditBlueprint(projectBlueprint);
  if (!projectBlueprintAudit.ok) {
    const reason = projectBlueprintAudit.errors.join(" · ");
    console.error("[project-blueprint] BLOCK_GENERATION:", reason);
    const err = new Error(`BLOCK_GENERATION: ${reason}`) as Error & { code?: string; reason?: string; missing?: string[]; fix?: string };
    err.code = "BLOCK_GENERATION";
    err.reason = reason;
    err.missing = projectBlueprintAudit.errors;
    err.fix = "Ajustar prompt/classificação para que resolveBlueprint() produza tipo, categoria, páginas (>=4 se não-web), módulos (>=3), entidades (>=3) e camadas SaaS marketing+auth+product.";
    throw err;
  }
  const projectBlueprintDirective = renderBlueprint(projectBlueprint);

  // Spec local baseado no ProjectBlueprint (nunca genérico, nunca VetFlow hardcoded).
  const localSpec = generateSystemSpecLocal(prompt, category, projectBlueprint);

  // V3 — etapa de planejamento (Blueprint) recebe o ProjectBlueprint como contrato.
  const { planBlueprint, blueprintToDirective } = await import("./system-blueprint.server");
  const blueprint = await planBlueprint(prompt, userId, category, projectBlueprint);
  const blueprintDirective = [
    projectBlueprintDirective,
    blueprint ? blueprintToDirective(blueprint) : "",
  ].filter(Boolean).join("\n\n");

  const startedAt = Date.now();
  try {
    const { loadLearningDirective } = await import("./system-learning.server");
    const { detectNiche } = await import("./niche-library.server");
    const { validateSpecAgainstNiche, validationToRetryDirective } = await import("./spec-niche-validator.server");
    const learnDirective = await loadLearningDirective(category ?? "saas", projectBlueprint.nicho ?? undefined);
    const pack = detectNiche(prompt);

    let composed: SystemSpec | null = null;
    let lastValidation: ReturnType<typeof validateSpecAgainstNiche> | null = null;
    let retryDirective = "";
    const MAX_ATTEMPTS = 2;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const { PROJECT_CREATOR_DIRECTIVE } = await import("./project-creator-directive");
      const extra = [
        category ? `CATEGORIA: ${category}` : "",
        PROJECT_CREATOR_DIRECTIVE,
        blueprintDirective,
        learnDirective,
        retryDirective,
      ].filter(Boolean).join("\n\n");

      const aiSpec = await callLLM(prompt, userId, extra, projectBlueprint.nicho ?? undefined);
      const merged: SystemSpec = {
        ...aiSpec,
        systemType: aiSpec.systemType || localSpec.systemType,
        intention: { ...localSpec.intention, ...aiSpec.intention },
        entities: aiSpec.entities ?? [],
        states: aiSpec.states ?? [],
        flows: aiSpec.flows ?? [],
        modules: aiSpec.modules ?? [],
        pages: aiSpec.pages ?? [],
        routes: aiSpec.routes ?? [],
        components: aiSpec.components ?? [],
        navigation: aiSpec.navigation ?? [],
        roles: aiSpec.roles ?? [],
        permissions: aiSpec.permissions ?? [],
      };
      if (blueprint) (merged as unknown as { blueprint?: unknown }).blueprint = blueprint;
      assertPromptDomainSpec(merged, prompt);
      const verdict = validateSystemSpec(merged);
      if (!verdict.ok) throw new Error("SYSTEM_SPEC_INVALID_STRUCTURE");

      const { composeUI } = await import("./ui-composer.server");
      composed = composeUI(merged, category ?? "saas", pack ?? undefined);

      if (!pack) return composed;

      lastValidation = validateSpecAgainstNiche(
        composed as unknown as Parameters<typeof validateSpecAgainstNiche>[0],
        pack,
      );
      (composed as unknown as { nicheValidation?: unknown }).nicheValidation = lastValidation;

      if (lastValidation.ok) {
        console.log(`[system-spec] niche ok (${pack.key}) attempt=${attempt}`);
        return composed;
      }

      console.warn(`[system-spec] niche gaps attempt=${attempt} (${pack.key}, score=${lastValidation.score.toFixed(2)}):`, lastValidation.gaps.join(" | "));
      if (attempt < MAX_ATTEMPTS) retryDirective = validationToRetryDirective(lastValidation, pack);
    }

    if (lastValidation && !lastValidation.ok && pack) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.rpc("record_learning_pattern", {
          _category: pack.key,
          _pattern: lastValidation.gaps.slice(0, 3).join(" | ").slice(0, 240) || "niche_gap",
          _kind: "niche_gap",
          _success: false,
          _example: { suggestions: lastValidation.suggestions.slice(0, 3) },
        });
      } catch { /* best-effort */ }
    }
    if (composed) return composed;
  } catch (err) {
    const reason = (err as Error).message;
    console.warn("[system-spec] IA falhou, usando engine local como fallback:", reason);
    await logQualityFallback({
      flow: "system-spec",
      userId,
      reason,
      startedAt,
      meta: { category: category ?? null, source: "local-engine" },
    });
  }


  // Fallback: engine local determinístico (já é completo por construção).
  const verdict = validateSystemSpec(localSpec);
  const base = verdict.ok ? localSpec : generateSystemSpecLocal(prompt, category, projectBlueprint);
  // Sintetiza blueprint mínimo a partir do spec local para o UIComposer compor as telas.
  const { completeBlueprintDesign } = await import("./system-blueprint.server");
  const synth = {
    summary: projectBlueprint.objetivo ?? "", goal: projectBlueprint.objetivo ?? "", audience: projectBlueprint.publico ?? "",
    businessName: base.intention?.business ?? "App",
    niche: projectBlueprint.nicho ?? category ?? "saas",
    modules: (projectBlueprint.modulos ?? []).map((name) => ({ name, purpose: name, entities: [] })),
    navigation: [],
    pages: (base.pages ?? []).map((p) => ({ slug: p.slug, title: p.title ?? p.slug, type: p.type, module: p.entity, sections: [] })),
    kpis: [], charts: [], integrations: [], uxNotes: "",
    // Design completo (16 chaves) — evita tela preta por defaults do renderer.
    design: completeBlueprintDesign({ palette: "indigo", font: "sans", density: "comfortable", layout: "sidebar" }),
  };
  (base as unknown as { blueprint?: unknown }).blueprint = synth;
  const { composeUI } = await import("./ui-composer.server");
  const { detectNiche } = await import("./niche-library.server");
  const fbPack = detectNiche(prompt);
  return composeUI(base, category ?? "saas", fbPack ?? undefined);
}

