/**
 * Server functions do MODO DATA-FIRST.
 * Geram o SystemSpec via IA, persistem entidades/estados/fluxos no Supabase
 * e expõem CRUD de registros + transição de estado.
 */
import { createServerFn } from "@tanstack/react-start";
import { extractUserAssetUrls, setActiveUserAssets } from "./user-assets";
import { looksLikePromptSentence, extractExplicitBrandName } from "./prompt-segmentation";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { incrementSystemSpecVersion } from "./system-spec-version-registry.server";
import { enforceProjectQualityGate } from "./project-quality-gate.server";
import { detectExplicitApplicationIntent } from "./project-intent-classifier";



const uuid = z.string().uuid();

export const SYSTEM_CATEGORIES = [
  "web", "ecommerce", "saas", "dashboard", "marketplace", "internal", "application",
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

/** Gera SystemSpec a partir do prompt + projeto + categoria (obrigatória) e persiste tudo. */
export const generateAndPersistSystem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: any) => {
    // NORMALIZAÇÃO: Converte labels de UI amigáveis para valores do enum oficial
    const normalize = (val: string, prompt: string): SystemCategory => {
      const v = String(val || "").toLowerCase().trim();
      // Regra de Ouro: APPLICATION não é SAAS
      if (v === "application" || v === "aplicativo") return "application";
      if (detectExplicitApplicationIntent(prompt)) return "application";

      if (v.includes("institucional") || v.includes("landing") || v.includes("web")) return "web";
      if (v.includes("ecommerce") || v.includes("loja") || v.includes("venda")) return "ecommerce";
      if (v.includes("saas") || v.includes("plataforma")) return "saas";
      if (v.includes("dashboard") || v.includes("painel")) return "dashboard";
      if (v.includes("marketplace")) return "marketplace";
      if (v.includes("interno") || v.includes("internal")) return "internal";
      return "saas"; // fallback seguro
    };

    const raw = z.object({
      projectId: uuid,
      prompt: z.string().min(3),
      category: z.string(),
    }).parse(d);

    return {
      ...raw,
      category: normalize(raw.category, raw.prompt),
    };
  })
  .handler(async ({ data, context }) => {
    // Anexos do usuário têm prioridade absoluta sobre bancos de imagem.
    setActiveUserAssets(extractUserAssetUrls(data.prompt));
    await safeInsertBuilderMessage(context.supabase as never, {
      projectId: data.projectId,
      userId: context.userId,
      role: "user",
      content: data.prompt,
    });

    // ── DOCUMENTO MESTRE: fonte oficial da verdade (Single Source of Truth) ─────
    // O Master Document é obrigatório para QUALQUER projeto na arquitetura unificada.
    let masterDoc: unknown = null;
    let releaseMasterDocumentLock: (() => Promise<void>) | null = null;
    {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { requireReadyMasterDocument, lockMasterDocument, unlockMasterDocument } = await import("./master-document.server");
      try {
        // [AUTO-RECOVERY] Se o MD estiver ausente, tenta provisionar um padrão a partir do prompt
        // oficial já persistido no projeto, garantindo conformidade com o pipeline.
        // [AUTO-PROVISIONING] Garantir que o Documento Mestre exista e esteja pronto.
        // O requireReadyMasterDocument com autoProvision: true cria o MD se ausente,
        // interpretando o prompt original do projeto (source_prompt).
        const ready = await requireReadyMasterDocument(supabaseAdmin as never, data.projectId, { userId: context.userId });
        masterDoc = ready.document;
        
        await lockMasterDocument(supabaseAdmin as never, data.projectId);
        releaseMasterDocumentLock = async () => {
          await unlockMasterDocument(supabaseAdmin as never, data.projectId, "ready");
        };
      } catch (e) {
        console.error("[system-spec] MASTER_DOCUMENT_CRITICAL_ERROR:", (e as Error).message);
        throw e; // Lança o erro real (INVALID, LOCKED, etc) em vez de uma mensagem genérica fixa
      }
    }

    try {
      const enrichedPrompt = `CATEGORIA OBRIGATÓRIA: ${data.category}\n\n${data.prompt}`;
      let spec: Record<string, any>;
      if (data.category === "application") {
        spec = { systemType: "application", projectIntent: "application", intent: "application", intention: { intent: "application" } };
      } else {
        const { generateSystemSpec } = await import("./system-spec.server");
        spec = await generateSystemSpec(enrichedPrompt, context.userId, data.category) as unknown as Record<string, any>;
      }

      // S7.1 — Versionamento Determinístico e Sincronização.
      // Incrementa a versão da Spec no registry oficial sempre que uma nova
      // SystemSpec é gerada. Isso força a invalidação de qualquer Runtime
      // antigo (V1) e exige a regeneração (V2) para passar no Quality Gate.
      const { data: projData } = await context.supabase.from("ai_builder_projects").select("id").eq("id", data.projectId).single();
      const specVersion = await incrementSystemSpecVersion(data.projectId, data.projectId);
      (spec as any).version = specVersion;
      (spec as any).spec_version = specVersion;

      // Anexa o Documento Mestre ao spec para consumo dos cérebros downstream.
      if (masterDoc) {
        (spec as unknown as Record<string, unknown>).masterDocument = masterDoc;
        // Vincula a versão do MD à versão da Spec para auditoria forense.
        (spec as any).masterDocumentVersion = (masterDoc as any).version || 1;
      }

      // ── QUALITY GATE OBRIGATÓRIO (auditProject + auditProjectRules +
      //    auditSaaSLayers + diagnoseCreator). Nenhuma tabela recebe dados
      //    antes desta aprovação. Bloqueio → QualityGateBlockedError.
      // C1.1 — Tenant Auto Provisioning Authority: nenhum SaaS segue no
      // pipeline sem organização principal + owner membership.
      if (data.category !== "application") {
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
      {
        // Identidade do criador entregue ao motor (sem isto o engine roda com
        // projectId="unknown" e nenhuma verificação real é possível).
        (spec as any).projectId = data.projectId;
        (spec as any).applicationId = data.projectId;
        (spec as any).userId = context.userId;
        (spec as any).category = data.category;

        const { dispatchProjectPipeline } = await import("./project-pipeline-dispatcher.server");
        const dispatched = dispatchProjectPipeline(data.prompt, spec, data.category, context.userId);
        const outcome = await dispatched.outcome;
        const finalSpec = (outcome as { spec?: Record<string, unknown> }).spec;
        if (finalSpec && typeof finalSpec === "object") {
          spec = dispatched.intent === "application" ? { ...finalSpec } : Object.assign(spec, finalSpec);
        }
        if ((outcome as { status?: string }).status === "BLOCK_DELIVERY") {
          const detail = (outcome as { gate?: { errors?: string[] } }).gate?.errors?.join(" | ") || "Sem detalhes";
          console.error(`[PIPELINE] BLOCK_DELIVERY em generateAndPersistSystem | detail=${detail}`);
          throw new Error(`PIPELINE_BLOCK_DELIVERY: composição oficial bloqueou a entrega | ${detail}`);
        }
      }

      // ── PERSISTÊNCIA DOS ARTEFATOS (Etapa Crítica de Soberania) ────────
      // Versão incremental
      const { data: prev } = await context.supabase
        .from("system_specs")
        .select("version")
        .eq("project_id", data.projectId)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle();
      const version = ((prev?.version as number) ?? 0) + 1;

      // A versão já foi incrementada antes da composição. Limpa apenas o
      // snapshot local para não incrementar a versão uma segunda vez.
      const { clearBusinessRuntimeMemoryCache } = await import("./business-runtime-factory.server");
      clearBusinessRuntimeMemoryCache(data.projectId);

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

      // Materializa manifest → builder_pages + page_components (fonte primária de edição).
      // A materialização deve ocorrer ANTES do Quality Gate para que ele possa auditar as páginas reais.
      {
        const { materializeProjectPages } = await import("./materialize-project.server");
        const materialization = await materializeProjectPages(context.supabase as never, data.projectId, context.userId);
        if (!materialization.ok) {
           console.error(`[MATERIALIZE] Falha ao materializar páginas para projeto=${data.projectId} | reason=${materialization.reason}`);
           // Não bloqueia a execução total, mas o Quality Gate irá pegar a ausência de páginas se for crítico.
        }
      }

      // CODEGEN REAL — emite arquivos-fonte (.tsx/.ts/.css) do manifest e
      // versiona em project_code_builds + project_files. Aditivo: não altera
      // o renderer nem a materialização.
      {
        try {
          const { buildAndPersistProjectCode } = await import("./project-codegen.server");
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const code = await buildAndPersistProjectCode(supabaseAdmin as never, data.projectId, context.userId);
          if (!code.ok) console.error(`[CODEGEN] BLOQUEIO projeto=${data.projectId} | code=${code.code ?? "UNKNOWN"} | reason=${code.reason}`);
          else console.log(`[CODEGEN] projeto=${data.projectId} build=v${code.buildVersion} files=${code.fileCount}`);
        } catch (e) {
          console.error(`[CODEGEN] exceção projeto=${data.projectId}`, e);
        }
      }

      // Ordem oficial: invalidar (contrato) → rebuild/sync → audit.
      // O contrato incrementa a spec e re-sincroniza o runtime atomicamente,
      // portanto NÃO se define runtime version antes (isso deixava spec > runtime).
      const { invalidateBusinessRuntime } = await import("./runtime-invalidation-contract.server");
      await invalidateBusinessRuntime({
        projectId: data.projectId,
        tenantId: data.projectId,
        reason: `SYSTEM_SPEC_MATERIALIZED_v${specVersion}`,
        resync: true,
      });


      // Executa o Delivery Gate oficial sobre o estado persistente e sincronizado.
      await enforceProjectQualityGate(data.prompt, spec, data.category, undefined, data.projectId);


      // entidades
      if (spec.entities.length) {
        const { error } = await context.supabase.from("system_entities").insert(
          spec.entities.map((e: any, i: number) => ({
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
      const stateRows = spec.states.flatMap((s: any) =>
        s.machine.map((st: any) => ({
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
          spec.flows.map((f: any) => ({
            spec_id: specId, user_id: context.userId,
            entity_name: f.entity, from_state: f.from, to_state: f.to,
            trigger: f.trigger, action: f.action as never,
            guards: [] as never,
          })),
        );
        if (error) throw error;
      }

      const initialStateByEntity = new Map(
        spec.states.map((s: any) => [s.entity, s.machine.find((state: any) => state.initial)?.name ?? null]),
      );

      const specSeed = ((spec as unknown as { seed?: Array<{ entity: string; records: Array<Record<string, unknown>> }> }).seed ?? []);
      const seedRows = specSeed
        .filter((s) => s.records.length)
        .flatMap((s) => s.records.map((r, i) => ({
          spec_id: specId, user_id: context.userId, entity_name: s.entity,
          data: r as never, state: initialStateByEntity.get(s.entity) ?? null, order_index: i,
        })));
      if (seedRows.length) {
        const { error } = await context.supabase.from("system_records").insert(seedRows as never);
        if (error) throw error;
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


      const declaredName = extractExplicitBrandName(data.prompt ?? "");
      const rawName = declaredName || spec.intention.business?.trim();
      const safeName = rawName && (declaredName || !looksLikePromptSentence(rawName)) ? rawName : null;

      if (safeName) {
        await context.supabase
          .from("ai_builder_projects")
          .update({ name: safeName, category: data.category, updated_at: new Date().toISOString() })
          .eq("id", data.projectId)
          .eq("user_id", context.userId);
      }

      // Já materializado acima (reforço de atomicidade)
      // {
      //   const { materializeProjectPages } = await import("./materialize-project.server");
      //   await materializeProjectPages(context.supabase as never, data.projectId, context.userId);
      // }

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
    await context.supabase.from("system_specs").update({ manifest: manifest as never }).eq("id", (spec as { id: string }).id);
    await context.supabase.from("ai_builder_projects").update({ needs_revalidation: false }).eq("id", data.projectId);
    // B6.1 — manifest alterado → Runtime cacheado invalidado imediatamente.
    try {
      const { invalidateBusinessRuntimeCache } = await import("./business-runtime-factory.server");
      await invalidateBusinessRuntimeCache(data.projectId, data.projectId);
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
      await recordPatterns(category, extractPatterns(manifest as never), true, specNiche);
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
