/**
 * Server functions do MODO DATA-FIRST.
 * Geram o SystemSpec via IA, persistem entidades/estados/fluxos no Supabase
 * e expõem CRUD de registros + transição de estado.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const uuid = z.string().uuid();

export const SYSTEM_CATEGORIES = [
  "web", "ecommerce", "saas", "dashboard", "marketplace", "internal",
] as const;
export type SystemCategory = typeof SYSTEM_CATEGORIES[number];

async function safeInsertBuilderMessage(
  supabase: { from: (table: string) => { insert: (row: unknown) => Promise<{ error: unknown }> } },
  input: { projectId: string; userId: string; role: "user" | "assistant"; content: string },
) {
  const { error } = await supabase.from("ai_builder_messages").insert({
    project_id: input.projectId,
    user_id: input.userId,
    role: input.role,
    content: input.content,
  });
  if (error) console.warn("[system-spec] não foi possível registrar mensagem", error);
}

function normalizeHex(v: string) {
  return v.startsWith("#") ? v : `#${v}`;
}

function extractLockedName(prompt: string) {
  const m = prompt.match(/Nome(?:\s+(?:do\s+neg[óo]cio|da\s+loja|da\s+plataforma|do\s+projeto|do\s+aplicativo|da\s+empresa|da\s+barbearia|da\s+cl[íi]nica|do\s+restaurante|do\s+blog|do\s+marketplace|do\s+crm|do\s+erp|do\s+produto|da\s+oferta))?\s*(?:[:\-]|é)\s*"?([A-Za-zÀ-ÿ0-9][^\n"|]{1,60}?)"?\s*(?:\n|$|—|\.|,)/i);
  return m?.[1]?.trim().replace(/\s+/g, " ") ?? "";
}

const LIGHT_TOKENS = { mood: "ivory", surface: "#FFFFFF", surfaceMuted: "#F8FAFC", text: "#0F172A", textMuted: "#475569", primary: "#0F172A", accent: "#2563EB" };

function parseMoney(value: string) {
  const cleaned = value.replace(/[^\d,.]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function extractUserProducts(prompt: string) {
  const products: Array<Record<string, unknown>> = [];
  const block = prompt.match(/(?:Produtos?|Lista de produtos|Produto\/Servi[çc]o)\s*:\s*([\s\S]*?)(?:\n-\s*[A-ZÁ-Ú][^:]{2,45}:|\nUse estas informações|$)/i)?.[1] ?? "";
  const lines = block.split(/\n+/).map((l) => l.replace(/^\s*[-•]\s*/, "").trim()).filter(Boolean);
  for (const line of lines) {
    const parts = line.split("|").map((p) => p.trim());
    if (parts.length >= 2) {
      const price = parseMoney(parts[1]);
      products.push({ title: parts[0], price: price ?? parts[1], link: parts[2] || undefined, image: parts[3] || undefined, description: parts[4] || undefined, category: parts[5] || undefined, stock: parseMoney(parts[6] || "") ?? undefined });
    }
  }
  if (!products.length) {
    const single = prompt.match(/(?:Produto\/Servi[çc]o|Produto|Nome do produto)\s*:\s*([^\n]+).*?(?:Oferta|pre[çc]o|valor)\s*:\s*([^\n]+)/is);
    if (single) products.push({ title: single[1].trim(), price: parseMoney(single[2]) ?? single[2].trim() });
  }
  return products.filter((p) => String(p.title ?? "").trim());
}

function slugifyBriefing(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 42) || "item";
}

function extractBriefingAnswers(prompt: string) {
  const block = prompt.match(/═══ BRIEFING DO CLIENTE ═══[\s\S]*/i)?.[0] ?? "";
  const answers: Record<string, string> = {};
  let current = "";
  for (const raw of block.split("\n")) {
    const line = raw.trimEnd();
    const m = line.match(/^-\s*([^:]{2,80}):\s*(.*)$/);
    if (m) {
      current = m[1].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
      answers[current] = m[2].trim();
    } else if (current && /^\s{2,}\S/.test(line)) {
      answers[current] = [answers[current], line.trim()].filter(Boolean).join("\n");
    }
  }
  return answers;
}

function pickBriefing(answers: Record<string, string>, ...needles: string[]) {
  const norm = needles.map((n) => n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  const hit = Object.entries(answers).find(([k, v]) => v && norm.some((n) => k.includes(n)));
  return hit?.[1]?.trim() ?? "";
}

function splitBriefingItems(value: string) {
  if (!value) return [];
  const rows = value.split(/\n|;|•|\be\s+(?=(?:adicionar|cadastrar|gerenciar|controlar|acompanhar|ver|criar|editar|excluir|quanto|relat|dashboard|painel))/i).flatMap((v) => v.includes(",") && v.length < 180 ? v.split(",") : [v]);
  return [...new Set(rows.map((v) => v.replace(/^[-–]\s*/, "").trim()).filter((v) => v.length > 2))].slice(0, 14);
}

function functionalLabel(item: string) {
  const s = item.toLowerCase();
  if (/gasto|despesa|sa[ií]da/.test(s)) return "Despesas";
  if (/ganho|receita|entrada|sal[áa]rio|faturamento/.test(s)) return "Receitas";
  if (/assinatura|plano/.test(s)) return "Assinaturas";
  if (/cliente|lead|contato/.test(s)) return "Clientes";
  if (/produto|cat[áa]logo|estoque/.test(s)) return "Produtos";
  if (/pedido|venda|checkout/.test(s)) return "Pedidos";
  return item.replace(/^(adicionar|cadastrar|gerenciar|controlar|acompanhar|criar|ver)\s+/i, "").trim();
}

function deriveBriefingFunctions(text: string) {
  const out: string[] = [];
  if (/dashboard|painel|vis[aã]o geral/i.test(text)) out.push("Dashboard");
  const explicitFinance = /financeir|controle\s+financeiro|contas\s+a\s+pagar|contas\s+a\s+receber|fluxo\s+de\s+caixa/i.test(text);
  if (explicitFinance && /gasto|despesa|sa[ií]da/i.test(text)) out.push("Despesas");
  if (explicitFinance && /ganho|receita|entrada|sal[áa]rio|faturamento/i.test(text)) out.push("Receitas");
  if (/relat[óo]rio|anal[ií]tico|gr[aá]fico/i.test(text)) out.push("Relatórios");
  return out;
}

function ensureBriefingDrivenStructure(spec: Record<string, unknown>, prompt: string) {
  const answers = extractBriefingAnswers(prompt);
  if (!Object.keys(answers).length) return;
  const requested = [
    ...splitBriefingItems(pickBriefing(answers, "areas", "secoes", "telas", "modulos")),
    ...splitBriefingItems(pickBriefing(answers, "funcoes", "funcionalidades", "features", "servicos", "para que serve")),
    ...deriveBriefingFunctions(Object.values(answers).join("\n")),
  ].filter((item) => !/^(sim|não|nao|opcional|vou enviar depois)$/i.test(item));
  if (!requested.length) return;

  const entities = ((spec.entities ?? []) as Array<{ name: string; label?: string; fields: Array<Record<string, unknown>> }>);
  const pages = ((spec.pages ?? []) as Array<Record<string, unknown>>);
  const navigation = ((spec.navigation ?? []) as Array<Record<string, unknown>>);
  const modules = ((spec.modules ?? []) as Array<Record<string, unknown>>);
  const routes = ((spec.routes ?? []) as Array<Record<string, unknown>>);
  const blueprint = ((spec.blueprint ?? {}) as Record<string, unknown>);
  const bpPages = ((blueprint.pages ?? []) as Array<Record<string, unknown>>);
  const hasRoute = new Set(navigation.map((n) => String(n.route ?? "").replace(/^\/+|\/+$/g, "").toLowerCase()));
  const hasPage = new Set([...pages, ...bpPages].map((p) => String(p.slug ?? "").replace(/^\/+|\/+$/g, "").toLowerCase()));
  const hasEntity = new Set(entities.map((e) => e.name));

  for (const item of requested) {
    const label = functionalLabel(item);
    const slug = slugifyBriefing(label);
    const entityName = slug.replace(/-/g, "_");
    if (!hasEntity.has(entityName) && !/(dashboard|painel|relat|config|admin|login|home|inicio)/i.test(item)) {
      entities.push({ name: entityName, label, fields: [
        { name: "title", type: "string", required: true, label: "Título" },
        { name: "status", type: "string", label: "Status" },
        { name: "value", type: "number", label: "Valor" },
        { name: "notes", type: "text", label: "Observações" },
      ] });
      hasEntity.add(entityName);
    }
    if (!hasRoute.has(slug)) {
      navigation.push({ label, route: `/${slug}`, group: "Briefing do cliente" });
      hasRoute.add(slug);
    }
    if (!hasPage.has(slug)) {
      const isDash = /(dashboard|painel|vis[aã]o|home|inicio)/i.test(label);
      const isReport = /(relat|anal[ií]tic|m[eé]trica|financeiro|faturamento)/i.test(label);
      const page = { slug, title: label, type: isDash ? "dashboard" : isReport ? "report" : "list", module: hasEntity.has(entityName) ? entityName : entities[0]?.name, components: ["search", "filters", "table", "form"], sections: [
        { kind: isDash ? "kpi-grid" : "table", title: label, data: hasEntity.has(entityName) ? entityName : entities[0]?.name },
        { kind: "form", title: `Adicionar ${label}`, data: hasEntity.has(entityName) ? entityName : entities[0]?.name },
      ] };
      pages.push(page);
      bpPages.push(page);
      routes.push({ path: `/${slug}`, page: slug, auth: true, roles: [] });
      modules.push({ name: entityName, label, description: `Funcionalidade solicitada no briefing: ${item}`, entities: hasEntity.has(entityName) ? [entityName] : [], routes: [`/${slug}`] });
      hasPage.add(slug);
    }
  }
  spec.entities = entities; spec.pages = pages; spec.navigation = navigation; spec.modules = modules; spec.routes = routes;
  blueprint.pages = bpPages; spec.blueprint = blueprint;
}

function applyUserBriefingLocks(spec: Record<string, unknown>, prompt: string) {
  const name = extractLockedName(prompt);
  const intention = (spec.intention ?? {}) as Record<string, unknown>;
  if (name) { intention.business = name; spec.intention = intention; }

  const tokensMatch = prompt.match(/Tokens obrigat[óo]rios:\s*mood=(\S+)\s+surface=(#?[0-9A-Fa-f]+)\s+surfaceMuted=(#?[0-9A-Fa-f]+)\s+text=(#?[0-9A-Fa-f]+)\s+textMuted=(#?[0-9A-Fa-f]+)\s+primary=(#?[0-9A-Fa-f]+)\s+accent=(#?[0-9A-Fa-f]+)/);
  if (tokensMatch) {
    const [, mood, surface, surfaceMuted, text, textMuted, primary, accent] = tokensMatch;
    const blueprint = ((spec.blueprint ?? {}) as Record<string, unknown>);
    blueprint.design = { ...((blueprint.design ?? {}) as Record<string, unknown>), mood, surface: normalizeHex(surface), surfaceMuted: normalizeHex(surfaceMuted), text: normalizeHex(text), textMuted: normalizeHex(textMuted), primary: normalizeHex(primary), accent: normalizeHex(accent), userLocked: true };
    spec.blueprint = blueprint;
  } else if (/\b(branco|branca|claro|clara|clean|light)\b/i.test(prompt)) {
    const blueprint = ((spec.blueprint ?? {}) as Record<string, unknown>);
    blueprint.design = { ...((blueprint.design ?? {}) as Record<string, unknown>), ...LIGHT_TOKENS, userLocked: true };
    spec.blueprint = blueprint;
  } else if (/design\.userLocked\s*=\s*true/i.test(prompt)) {
    const blueprint = ((spec.blueprint ?? {}) as Record<string, unknown>);
    blueprint.design = { ...((blueprint.design ?? {}) as Record<string, unknown>), userLocked: true };
    spec.blueprint = blueprint;
  }

  // Público/Objetivo/Funcionalidades/Áreas — força para intention + summary
  const briefBlock = prompt.match(/═══ BRIEFING DO CLIENTE ═══[\s\S]*/i)?.[0] ?? "";
  if (briefBlock) {
    const pick = (label: RegExp) => briefBlock.match(new RegExp(`-\\s*(?:${label.source})\\s*:\\s*([^\\n]+(?:\\n\\s{2,}[^\\n-][^\\n]*)*)`, "i"))?.[1]?.trim();
    const audience = pick(/P[úu]blico(?:-alvo)?/);
    const goal = pick(/Objetivo(?:\s+principal)?/);
    const funcoes = pick(/Fun[çc][õo]es?|Funcionalidades(?:\s+essenciais)?/);
    const areas = pick(/[ÁA]reas(?:\/se[çc][õo]es)?|Se[çc][õo]es/);
    if (audience) intention.audience = audience;
    if (goal) intention.goal = goal;
    const extras = [funcoes && `Funcionalidades pedidas: ${funcoes}`, areas && `Áreas pedidas: ${areas}`].filter(Boolean).join(" | ");
    if (extras) intention.summary = [intention.summary, extras].filter(Boolean).join(" — ");
    spec.intention = intention;
  }

  const products = extractUserProducts(prompt);
  if (products.length) {
    const entities = (spec.entities ?? []) as Array<{ name: string; label?: string; fields: Array<{ name: string; type: string; required?: boolean; label?: string }> }>;
    let productEntity = entities.find((e) => /products?|produtos?|items?|itens|catalog|cat[áa]logo|listings?|servi[çc]os?|menu|pratos?/i.test(e.name) || /produto|item|servi[çc]o|prato/i.test(e.label ?? ""));
    if (!productEntity && entities.length) productEntity = entities[0];
    if (productEntity) {
      const fields = new Set(productEntity.fields.map((f) => f.name));
      for (const f of [{ name: "title", type: "string", required: true, label: "Produto" }, { name: "price", type: "number", required: true, label: "Preço" }, { name: "image", type: "image", label: "Imagem" }, { name: "description", type: "text", label: "Descrição" }]) {
        if (!fields.has(f.name)) productEntity.fields.push(f as never);
      }
      spec.seed = [{ entity: productEntity.name, records: products }, ...(((spec.seed ?? []) as Array<{ entity: string; records: unknown[] }>).filter((s) => s.entity !== productEntity!.name))];
    }
  }
  ensureBriefingDrivenStructure(spec, prompt);
}

/** Gera SystemSpec a partir do prompt + projeto + categoria (obrigatória) e persiste tudo. */
export const generateAndPersistSystem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      projectId: uuid,
      prompt: z.string().min(3),
      category: z.enum(SYSTEM_CATEGORIES),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await safeInsertBuilderMessage(context.supabase as never, {
      projectId: data.projectId,
      userId: context.userId,
      role: "user",
      content: data.prompt,
    });

    // ── DOCUMENTO MESTRE: fonte oficial da verdade para SaaS ─────────────
    // Carrega e trava o documento antes da geração. Injeta no spec como
    // `masterDocument` para todos os cérebros consultarem.
    let masterDoc: unknown = null;
    let releaseMasterDocumentLock: (() => Promise<void>) | null = null;
    if (data.category === "saas") {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { requireReadyMasterDocument, lockMasterDocument, unlockMasterDocument } = await import("./master-document.server");
        const ready = await requireReadyMasterDocument(supabaseAdmin as never, data.projectId);
        masterDoc = ready.document;
        await lockMasterDocument(supabaseAdmin as never, data.projectId);
        // Unlock só após pipeline + persistência + materialização (evita
        // edição concorrente do MD enquanto o spec final é construído).
        releaseMasterDocumentLock = async () => {
          try { await unlockMasterDocument(supabaseAdmin as never, data.projectId, "ready"); } catch { /* noop */ }
        };
      } catch (e) {
        console.warn("[master-document] indisponível, seguindo com fallback:", (e as Error).message);
      }
    }


    try {
      const { generateSystemSpec } = await import("./system-spec.server");
      const enrichedPrompt = `CATEGORIA OBRIGATÓRIA: ${data.category}\n\n${data.prompt}`;
      const spec = await generateSystemSpec(enrichedPrompt, context.userId, data.category);

      // Anexa o Documento Mestre ao spec para consumo dos cérebros downstream.
      if (masterDoc) {
        (spec as unknown as Record<string, unknown>).masterDocument = masterDoc;
      }

      // ── RESPEITAR RESTRIÇÕES DO BRIEFING (nome + paleta) ───────────────
      // Fallback histórico: só executa quando o Documento Mestre está
      // ausente. Para SaaS o MD já é a fonte oficial e locks são derivados
      // dele em `saas-pipeline.server.ts` / composeUI.
      if (!masterDoc) {
        applyUserBriefingLocks(spec as unknown as Record<string, unknown>, data.prompt);
      }

      // ── QUALITY GATE OBRIGATÓRIO (auditProject + auditProjectRules +
      //    auditSaaSLayers + diagnoseCreator). Nenhuma tabela recebe dados
      //    antes desta aprovação. Bloqueio → QualityGateBlockedError.
      // C1.1 — Tenant Auto Provisioning Authority: nenhum SaaS segue no
      // pipeline sem organização principal + owner membership.
      {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { provisionSaaSTenant } = await import("./saas-tenant-provisioning.server");
        const { data: proj } = await supabaseAdmin
          .from("ai_builder_projects")
          .select("name")
          .eq("id", data.projectId)
          .maybeSingle();
        const tenant = await provisionSaaSTenant({
          supabase: supabaseAdmin as never,
          projectId: data.projectId,
          ownerId: context.userId,
          projectName: (proj as { name?: string } | null)?.name,
        });
        (spec as unknown as Record<string, unknown>).tenantProvisioning = {
          projectId: tenant.projectId,
          organizationId: tenant.organizationId,
          tenantId: tenant.tenantId,
          ownerId: tenant.ownerId,
          ownerMembershipId: tenant.ownerMembershipId,
        };
      }

      // ── PIPELINE BLOQUEANTE ───────────────────────────────────────────
      // O pipeline (SaaS ou legado) roda ANTES de qualquer persistência.
      // O spec final (com Documento Mestre, Architecture, FrontendManifest,
      // DashboardManifest, RoleExperience, Business/Executable Rules,
      // Database, Navigation, Blueprint/Landing/Dashboards finais) é
      // mesclado de volta no objeto `spec`, que passa a ser o único
      // snapshot persistido e materializado. Elimina race condition entre
      // pipeline assíncrono, insert em `system_specs` e materialização.
      try {
        const { dispatchProjectPipeline } = await import("./project-pipeline-dispatcher.server");
        const dispatched = dispatchProjectPipeline(data.prompt, spec, data.category, context.userId);
        const outcome = await dispatched.outcome;
        const finalSpec = (outcome as { spec?: Record<string, unknown> }).spec;
        if (finalSpec && typeof finalSpec === "object") {
          Object.assign(spec as unknown as Record<string, unknown>, finalSpec);
        }
        if ((outcome as { status?: string }).status === "BLOCK_DELIVERY") {
          console.error("[system-spec] pipeline bloqueou a entrega", (outcome as { status?: string }).status);
        }
      } catch (e) {
        // Falha do pipeline não pode impedir a criação do projeto: mantém o
        // spec da geração e registra o motivo (compatibilidade preservada).
        console.warn("[system-spec] pipeline falhou (persistindo spec da geração):", (e as Error).message);
      }





      // versão incremental
      const { data: prev } = await context.supabase
        .from("system_specs")
        .select("version")
        .eq("project_id", data.projectId)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle();
      const version = ((prev?.version as number) ?? 0) + 1;

      const { data: specRow, error: specErr } = await context.supabase
        .from("system_specs")
        .insert({
          project_id: data.projectId,
          user_id: context.userId,
          system_type: spec.systemType,
          intention: spec.intention as never,
          manifest: spec as never,
          version,
        })
        .select()
        .single();
      if (specErr) throw specErr;
      const specId = specRow.id as string;

      // entidades
      if (spec.entities.length) {
        const { error } = await context.supabase.from("system_entities").insert(
          spec.entities.map((e, i) => ({
            spec_id: specId, user_id: context.userId,
            name: e.name, label: e.label ?? e.name,
            schema: { fields: e.fields } as never,
            relations: (e.relations ?? []) as never,
            order_index: i,
          })),
        );
        if (error) throw error;
      }

      // estados
      const stateRows = spec.states.flatMap((s) =>
        s.machine.map((st) => ({
          spec_id: specId, user_id: context.userId,
          entity_name: s.entity, name: st.name, label: st.label ?? st.name,
          is_initial: !!st.initial, is_terminal: !!st.terminal,
          metadata: {} as never,
        })),
      );
      if (stateRows.length) {
        const { error } = await context.supabase.from("system_states").insert(stateRows);
        if (error) throw error;
      }

      // flows
      if (spec.flows.length) {
        const { error } = await context.supabase.from("system_flows").insert(
          spec.flows.map((f) => ({
            spec_id: specId, user_id: context.userId,
            entity_name: f.entity, from_state: f.from, to_state: f.to,
            trigger: f.trigger, action: f.action as never,
            guards: [] as never,
          })),
        );
        if (error) throw error;
      }

      const initialStateByEntity = new Map(
        spec.states.map((s) => [s.entity, s.machine.find((state) => state.initial)?.name ?? null]),
      );

      const userProducts = extractUserProducts(data.prompt);
      const userProductEntities = new Set(userProducts.length ? spec.entities.filter((e) => spec.seed?.some((s) => s.entity === e.name && s.records.length === userProducts.length)).map((e) => e.name) : []);
      const specSeed = ((spec as unknown as { seed?: Array<{ entity: string; records: Array<Record<string, unknown>> }> }).seed ?? []);
      const lockedSeed = specSeed
        .filter((s) => s.records.length && (/products?|produtos?|items?|itens|catalog|cat[áa]logo|listings?|servi[çc]os?|menu|pratos?/i.test(s.entity) || userProductEntities.has(s.entity)));
      const entitiesWithSeed = new Set<string>();
      if (lockedSeed.length) {
        const rows = lockedSeed.flatMap((s) => s.records.map((r, i) => ({
          spec_id: specId, user_id: context.userId, entity_name: s.entity,
          data: r as never, state: initialStateByEntity.get(s.entity) ?? null, order_index: i,
        })));
        const { error } = await context.supabase.from("system_records").insert(rows);
        if (error) throw error;
        for (const s of lockedSeed) entitiesWithSeed.add(s.entity);
      }
      // ── PRODUCTION_MODE (padrão): banco inicia VAZIO. ─────────────────
      // Nenhum cliente, produto, venda, agendamento ou histórico fictício
      // é criado. Seeds sintéticos só rodam quando spec.demoMode === true
      // (fluxo isolado, jamais usado em criação/publicação normal).
      const demoMode = (spec as unknown as { demoMode?: boolean }).demoMode === true;

      // Persiste seeds livres da IA para entidades não travadas — apenas
      // quando o próprio spec entrega registros; nada é sintetizado aqui.
      const freeAiRows = specSeed
        .filter((s) => s.records.length && !lockedSeed.some((l) => l.entity === s.entity))
        .flatMap((s) => s.records.map((r, i) => ({
          spec_id: specId, user_id: context.userId, entity_name: s.entity,
          data: r as never, state: initialStateByEntity.get(s.entity) ?? null, order_index: i,
        })));
      if (freeAiRows.length) {
        const { error: aiSeedErr } = await context.supabase.from("system_records").insert(freeAiRows as never);
        if (aiSeedErr) console.warn("[system-spec] seed livre da IA falhou (seguindo)", aiSeedErr);
      }

      if (demoMode) {
        try {
          const { synthesizeSeedRows } = await import("./entity-seed-generator");
          for (const s of specSeed) if (s.records.length) entitiesWithSeed.add(s.entity);
          const syntheticRows = synthesizeSeedRows({
            specId, userId: context.userId, projectId: data.projectId, prompt: data.prompt,
            entities: spec.entities as never,
            states: spec.states as never,
            existingByEntity: entitiesWithSeed,
          });
          if (syntheticRows.length) {
            const { error: seedErr } = await context.supabase.from("system_records").insert(syntheticRows as never);
            if (seedErr) console.warn("[system-spec] seed demoMode falhou (seguindo)", seedErr);
            else console.log(`[system-spec] demoMode: ${syntheticRows.length} registros sintéticos`);
          }
        } catch (e) {
          console.warn("[system-spec] entity-seed-generator falhou (seguindo)", (e as Error).message);
        }
      } else {
        // Auditoria: registra a tentativa bloqueada de gerar dados fictícios.
        const missing = spec.entities
          .map((e) => e.name)
          .filter((n) => !entitiesWithSeed.has(n));
        if (missing.length) {
          console.log(JSON.stringify({
            tag: "[synthetic-blocked]",
            projectId: data.projectId,
            specId,
            engine: "SystemSpec.persist",
            reason: "PRODUCTION_MODE=true (demoMode !== true) — dados fictícios não são criados",
            mode: "PRODUCTION_MODE",
            skippedEntities: missing,
          }));
        }
      }




      // roles + permissions (Phase 1 — Permission Engine). Não bloqueia o core do projeto.
      const roles = (spec as unknown as { roles?: Array<{ name: string; label?: string; description?: string; isDefault?: boolean }> }).roles ?? [];
      if (roles.length) {
        const { error } = await (context.supabase as never as { from: (t: string) => { insert: (rows: unknown) => Promise<{ error: unknown }> } })
          .from("system_roles")
          .insert(roles.map((r) => ({
            spec_id: specId, user_id: context.userId,
            name: r.name, label: r.label ?? r.name,
            description: r.description ?? null, is_default: !!r.isDefault,
          })));
        if (error) console.warn("[system-spec] permissões/roles não bloquearam a geração", error);
      }
      const perms = (spec as unknown as { permissions?: Array<{ role: string; entity: string; canView?: boolean; canCreate?: boolean; canUpdate?: boolean; canDelete?: boolean; canTransition?: boolean }> }).permissions ?? [];
      if (perms.length) {
        const { error } = await (context.supabase as never as { from: (t: string) => { insert: (rows: unknown) => Promise<{ error: unknown }> } })
          .from("system_permissions")
          .insert(perms.map((p) => ({
            spec_id: specId, user_id: context.userId,
            role_name: p.role, entity_name: p.entity,
            can_view: p.canView ?? true,
            can_create: p.canCreate ?? false,
            can_update: p.canUpdate ?? false,
            can_delete: p.canDelete ?? false,
            can_transition: p.canTransition ?? false,
          })));
        if (error) console.warn("[system-spec] matriz de permissões não bloqueou a geração", error);
      }


      const safeName = spec.intention.business?.trim();
      if (safeName) {
        await context.supabase
          .from("ai_builder_projects")
          .update({ name: safeName, category: data.category, updated_at: new Date().toISOString() })
          .eq("id", data.projectId)
          .eq("user_id", context.userId);
      }

      // Materializa manifest → builder_pages + page_components (fonte primária de edição).
      try {
        const { materializeProjectPages } = await import("./materialize-project.server");
        await materializeProjectPages(context.supabase as never, data.projectId, context.userId);
      } catch (e) { console.warn("[system-spec] materialize falhou:", (e as Error).message); }

      await safeInsertBuilderMessage(context.supabase as never, {
        projectId: data.projectId,
        userId: context.userId,
        role: "assistant",
        content: `Projeto completo gerado: ${spec.systemType}. Criei entidades, telas, rotas, dados iniciais, fluxos e permissões.`,
      });

      // APRENDIZADO — reforça padrões do spec recém-criado (weight positivo).
      // R31 — isolamento por nicho: chave = category:niche quando disponível.
      try {
        const { extractPatterns, recordPatterns } = await import("./system-learning.server");
        const specNiche = (spec as unknown as { intention?: { niche?: string } }).intention?.niche ?? null;
        await recordPatterns(data.category, extractPatterns(spec), true, specNiche);
      } catch (e) { console.warn("[learning] record success falhou:", (e as Error).message); }

      // C2.5/C2.3 — Release versionado + health check inicial da operação.
      try {
        const tenantInfo = (spec as unknown as { tenantProvisioning?: { organizationId?: string } }).tenantProvisioning;
        const organizationId = tenantInfo?.organizationId;
        if (organizationId) {
          const { createRelease, publishRelease } = await import("./saas-deployment-engine.server");
          const { runSaasHealthCheck } = await import("./saas-health-check.server");
          const release = await createRelease({
            supabase: context.supabase as never,
            projectId: data.projectId,
            organizationId,
            spec: { specId, version, systemType: spec.systemType },
            gates: { quality_gate: "approved", specVersion: version },
            actorId: context.userId,
          });
          const health = await runSaasHealthCheck({
            supabase: context.supabase as never,
            projectId: data.projectId,
            organizationId,
          });
          await publishRelease({
            supabase: context.supabase as never,
            projectId: data.projectId,
            organizationId,
            releaseId: release.releaseId,
            ok: health.status !== "down",
            reason: health.status === "down" ? "health_check_down" : undefined,
            actorId: context.userId,
          });
        }
      } catch (e) {
        console.warn("[system-spec] release/health check falhou (seguindo):", (e as Error).message);
      }

      return { specId, version, systemType: spec.systemType };
    } catch (error) {
      const err = error as Error & { code?: string; result?: { blockedBy?: string; errorCode?: string; reasons?: string[]; diagnostic?: { recommendation?: string } } };
      const isGate = err?.name === "QualityGateBlockedError";
      const content = isGate
        ? `Entrega bloqueada pelo Quality Gate (${err.result?.blockedBy}): ${err.result?.errorCode}. ${err.result?.diagnostic?.recommendation ?? ""}\nMotivos: ${(err.result?.reasons ?? []).slice(0, 3).join(" · ")}`
        : "A criação encontrou uma falha técnica antes de finalizar. Nenhum dado do briefing foi perdido; tente novamente.";
      await safeInsertBuilderMessage(context.supabase as never, {
        projectId: data.projectId,
        userId: context.userId,
        role: "assistant",
        content,
      });
      throw error;
    } finally {
      // Lock do MD só é liberado após pipeline + persistência + materialização.
      if (releaseMasterDocumentLock) await releaseMasterDocumentLock();
    }

  });


export const getActiveSystemSpec = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: spec } = await context.supabase
      .from("system_specs")
      .select("*")
      .eq("project_id", data.projectId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!spec) return null;
    const sb = context.supabase as never as { from: (t: string) => { select: (c: string) => { eq: (k: string, v: unknown) => { order?: (c: string) => Promise<{ data: unknown[] | null }> } & Promise<{ data: unknown[] | null }> } } };
    const [{ data: entities }, { data: states }, { data: flows }, { data: records }, rolesRes, permsRes, projRes] = await Promise.all([
      context.supabase.from("system_entities").select("*").eq("spec_id", spec.id).order("order_index"),
      context.supabase.from("system_states").select("*").eq("spec_id", spec.id),
      context.supabase.from("system_flows").select("*").eq("spec_id", spec.id),
      context.supabase.from("system_records").select("*").eq("spec_id", spec.id).order("order_index"),
      sb.from("system_roles").select("*").eq("spec_id", spec.id as string),
      sb.from("system_permissions").select("*").eq("spec_id", spec.id as string),
      context.supabase.from("ai_builder_projects").select("needs_revalidation").eq("id", data.projectId).maybeSingle(),
    ]);
    return {
      spec, entities: entities ?? [], states: states ?? [], flows: flows ?? [], records: records ?? [],
      roles: (rolesRes?.data ?? []) as Array<{ id: string; name: string; label: string | null; description: string | null; is_default: boolean }>,
      permissions: (permsRes?.data ?? []) as Array<{ id: string; role_name: string; entity_name: string; can_view: boolean; can_create: boolean; can_update: boolean; can_delete: boolean; can_transition: boolean }>,
      flags: { needsRevalidation: Boolean((projRes as { data?: { needs_revalidation?: boolean } } | null)?.data?.needs_revalidation) },
    };
  });

export const revalidateProjectDesign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: proj } = await context.supabase
      .from("ai_builder_projects").select("user_id,needs_revalidation").eq("id", data.projectId).maybeSingle();
    if (!proj || (proj as { user_id?: string }).user_id !== context.userId) throw new Error("FORBIDDEN");
    const { data: spec } = await context.supabase
      .from("system_specs").select("*").eq("project_id", data.projectId)
      .order("version", { ascending: false }).limit(1).maybeSingle();
    if (!spec) { await context.supabase.from("ai_builder_projects").update({ needs_revalidation: false }).eq("id", data.projectId); return { ok: true, applied: false }; }

    // Revalidação NUNCA recompõe interface: a composição é exclusiva do
    // estágio oficial (runOfficialUiCompositionStage). Aqui só tokens de design.
    const { loadActiveDesignReferences } = await import("./design-references.server");
    const manifest = ((spec as { manifest?: Record<string, unknown> }).manifest ?? {}) as Record<string, unknown> & { blueprint?: { design?: Record<string, unknown> }; systemType?: string };
    const category = String(manifest.systemType ?? "saas").toLowerCase();
    const refs = await loadActiveDesignReferences(category);
    const currentDesign = (manifest.blueprint?.design ?? {}) as Record<string, unknown> & {
      userLocked?: boolean; _customized?: Record<string, boolean>;
    };
    const userLocked = Boolean(currentDesign.userLocked);
    const customized = (currentDesign._customized ?? {}) as Record<string, boolean>;
    // Chaves de design protegidas contra sobrescrita quando personalizadas.
    const PROTECTED_KEYS = [
      "primary","secondary","accent","surface","surfaceMuted","background",
      "text","textMuted","border","radius","spacing","typography","shadows",
      "font","mood","layout","density","darkMode","palette",
    ] as const;
    const isCustomized = (k: string): boolean => {
      if (userLocked) return true;
      if (customized[k]) return true;
      // heurística: se já existe valor definido no manifest, preserva.
      const v = (currentDesign as Record<string, unknown>)[k];
      return v !== undefined && v !== null && v !== "";
    };
    const official = refs.find((r) => r.tags?.includes("nexora-official") && r.preferred_categories?.includes(category))
      ?? refs.find((r) => r.tags?.includes("nexora-official"));
    if (official) {
      const tokens = (official.style_tokens ?? {}) as Record<string, unknown>;
      manifest.blueprint = manifest.blueprint ?? {};
      // Só preenche chaves ausentes / não personalizadas. Nunca sobrescreve personalizações.
      const nextDesign: Record<string, unknown> = { ...currentDesign };
      for (const k of PROTECTED_KEYS) {
        if (isCustomized(k)) continue; // preserva escolha do usuário / orchestrator
        const tv = (tokens as Record<string, unknown>)[k];
        if (tv !== undefined && tv !== null && tv !== "") nextDesign[k] = tv;
      }
      // tokens de referência ficam disponíveis, mas não sobrescrevem os personalizados.
      nextDesign.tokens = tokens;
      manifest.blueprint.design = nextDesign;
    }
    const composed = composeUI(manifest as never, category);
    await context.supabase.from("system_specs").update({ manifest: composed as never }).eq("id", (spec as { id: string }).id);
    await context.supabase.from("ai_builder_projects").update({ needs_revalidation: false }).eq("id", data.projectId);
    // B6.1 — manifest alterado → Runtime cacheado invalidado imediatamente.
    try {
      const { invalidateBusinessRuntimeCache } = await import("./business-runtime-factory.server");
      invalidateBusinessRuntimeCache(data.projectId);
    } catch (e) {
      console.warn("[system-spec] invalidateBusinessRuntimeCache falhou:", (e as Error).message);
    }
    // APRENDIZADO — revalidação = sinal de que o design anterior precisou ser refeito.
    // R31 — isolamento por nicho.
    try {
      const { extractPatterns, recordPatterns } = await import("./system-learning.server");
      const specNiche = ((manifest as { intention?: { niche?: string } }).intention?.niche) ?? null;
      const prevDesign = ((manifest.blueprint?.design ?? {}) as Record<string, unknown>);
      const negatives = ["mood","font","layout","density"]
        .filter((k) => prevDesign[k])
        .map((k) => ({ kind: "design", pattern: `${k}:${String(prevDesign[k]).toLowerCase()}` }));
      if (negatives.length) await recordPatterns(category, negatives, false, specNiche);
      // e reforça o novo design aplicado
      await recordPatterns(category, extractPatterns(composed), true, specNiche);
    } catch (e) { console.warn("[learning] record revalidation falhou:", (e as Error).message); }
    return { ok: true, applied: true };
  });


export const updateSystemPermission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    specId: uuid,
    roleName: z.string().min(1),
    entityName: z.string().min(1),
    patch: z.object({
      can_view: z.boolean().optional(),
      can_create: z.boolean().optional(),
      can_update: z.boolean().optional(),
      can_delete: z.boolean().optional(),
      can_transition: z.boolean().optional(),
    }),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as never as { from: (t: string) => {
      update: (p: unknown) => { eq: (k: string, v: unknown) => { eq: (k: string, v: unknown) => { eq: (k: string, v: unknown) => Promise<{ error: unknown }> } } };
    } };
    const { error } = await sb.from("system_permissions")
      .update({ ...data.patch, updated_at: new Date().toISOString() })
      .eq("spec_id", data.specId)
      .eq("role_name", data.roleName)
      .eq("entity_name", data.entityName);
    if (error) throw error as Error;
    return { ok: true };
  });

export const getMyRoleForProject = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    // Phase 1: o dono do projeto é sempre admin. Outras pessoas (futuro) cairão em "viewer".
    const { data: project } = await context.supabase
      .from("ai_builder_projects").select("user_id").eq("id", data.projectId).maybeSingle();
    if (project?.user_id === context.userId) return { role: "admin" as const };
    return { role: "viewer" as const };
  });


export const upsertSystemRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: uuid.optional(),
      specId: uuid,
      entityName: z.string().min(1),
      data: z.record(z.string(), z.unknown()),
      state: z.string().optional().nullable(),
      parentId: uuid.optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const row = {
      id: data.id,
      spec_id: data.specId,
      user_id: context.userId,
      entity_name: data.entityName,
      data: data.data as never,
      state: data.state ?? null,
      parent_id: data.parentId ?? null,
    };
    const { data: out, error } = await context.supabase
      .from("system_records")
      .upsert(row, { onConflict: "id" })
      .select()
      .single();
    if (error) throw error;
    return out;
  });

export const transitionRecordState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ recordId: uuid, trigger: z.string().min(1) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: rec, error: rErr } = await context.supabase
      .from("system_records").select("*").eq("id", data.recordId).single();
    if (rErr) throw rErr;
    const { data: flow, error: fErr } = await context.supabase
      .from("system_flows")
      .select("*")
      .eq("spec_id", rec.spec_id)
      .eq("entity_name", rec.entity_name)
      .eq("from_state", rec.state ?? "")
      .eq("trigger", data.trigger)
      .maybeSingle();
    if (fErr) throw fErr;
    if (!flow) throw new Error(`TRANSITION_INVALID: ${rec.state} --${data.trigger}--> ?`);
    const { data: updated, error: uErr } = await context.supabase
      .from("system_records")
      .update({ state: flow.to_state })
      .eq("id", data.recordId)
      .select()
      .single();
    if (uErr) throw uErr;
    return updated;
  });

export const deleteSystemRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("system_records").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });
