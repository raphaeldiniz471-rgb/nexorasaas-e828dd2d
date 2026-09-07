/**
 * NEXORA — EDIT ORCHESTRATOR BRAIN
 *
 * Cérebro especialista para edição de projetos existentes.
 * Fluxo: Entender → Localizar → Planejar → Executar → Validar → Registrar.
 *
 * Fonte única: builder_pages + page_components (JSONB).
 * Execução automática (sem confirmação). Registro em audit_logs.
 */
import { z } from "zod";
import { nexoraCore } from "@/lib/nexora-core.server";
import { invalidateBusinessRuntime } from "./runtime-invalidation-contract.server";


const BRAIN_NAME = "NexoraEditOrchestratorBrain";
const FLOW = "editor.orchestrate";

type Json = Record<string, unknown>;
type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

import { ClarificationRequestSchema, type ClarificationRequest } from "./smart-clarification-engine.server";

const actionSchema = z.object({
  actions: z.array(
    z.object({
      op: z.enum([
        "update_component",
        "add_component",
        "remove_component",
        "reorder_component",
        "update_page",
        "update_design",
        "update_text",
        "update_style",
        "update_image",
        "update_link",
        "move_section",
        "update_project_name",
      ]),
      pageId: z.string().nullable(),
      componentId: z.string().nullable(),
      type: z.string().nullable(),
      content: z.unknown().nullable(),
      styles: z.unknown().nullable(),
      orderIndex: z.number().nullable(),
      pageFields: z.unknown().nullable(),
      design: z.unknown().nullable(),
      reason: z.string(),
      property: z.string().nullable().optional(),
      value: z.any().nullable().optional(),
    }),
  ),
  summary: z.string(),
  intent: z.string(),
  confidence: z.number().optional().nullable(),
  clarification: ClarificationRequestSchema.nullable().optional(),
});

type PlanAction = z.infer<typeof actionSchema>["actions"][number];


// ---------- Loader de contexto (compacto p/ o modelo) ----------
async function loadProjectSnapshot(supabase: any, projectId: string, userId: string) {
  const load = async () => {
    const { data: pages } = await supabase
      .from("builder_pages")
      .select("id,slug,title,status,order_index,meta")
      .eq("project_id", projectId)
      .eq("user_id", userId)
      .order("order_index", { ascending: true });
    const pageIds = (pages ?? []).map((p: any) => p.id);
    let components: any[] = [];
    if (pageIds.length) {
      const { data } = await supabase
        .from("page_components")
        .select("id,page_id,type,content,styles,order_index")
        .in("page_id", pageIds)
        .order("order_index", { ascending: true });
      components = data ?? [];
    }
    return { pages: pages ?? [], components };
  };

  let snap = await load();
  if (!snap.pages.length) {
    // Auto-materialização: projetos legados existem só no manifest.
    console.log(`[edit-orchestrator] auto-materializando project=${projectId}`);
    const { materializeProjectPages } = await import("./materialize-project.server");
    const r = await materializeProjectPages(supabase, projectId, userId);
    console.log(`[edit-orchestrator] materialize result`, r);
    if (r.ok && (r.pages > 0 || r.skipped)) snap = await load();
  }
  return snap;
}


function compactSnapshot(snap: { pages: any[]; components: any[] }) {
  const byPage = new Map<string, any[]>();
  for (const c of snap.components) {
    const arr = byPage.get(c.page_id) ?? [];
    arr.push({
      id: c.id,
      type: c.type,
      order: c.order_index,
      contentKeys: Object.keys(c.content ?? {}).slice(0, 12),
      contentSample: JSON.stringify(c.content ?? {}).slice(0, 400),
    });
    byPage.set(c.page_id, arr);
  }
  return snap.pages.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    status: p.status,
    order: p.order_index,
    components: byPage.get(p.id) ?? [],
  }));
}

// ---------- Planejador (LLM com schema estrito) ----------
async function planActions(args: {
  prompt: string;
  snapshot: ReturnType<typeof compactSnapshot>;
  userId: string;
  projectId: string;
}) {
  const system = `Você é o Nexora Edit Orchestrator Brain — um engenheiro de software de elite que edita projetos existentes.
NUNCA responda com texto explicativo. Responda APENAS com JSON válido no schema.

Regras de Ouro:
1. PRECISÃO DETERMINÍSTICA: Se o pedido do usuário for ambíguo (faltar onde mudar ou o que mudar), você DEVE preencher o campo "clarification" com uma pergunta contextual e opções extraídas do snapshot.
2. NUNCA INVENTE ALVOS: Se não estiver claro qual componente mudar, preencha "clarification" e deixe "actions": [].
3. FALLBACK DE INTELIGÊNCIA: Se o usuário pedir algo como "mude a cor para verde" sem especificar onde, e for uma mudança de cor global (que afete o site todo), use "op": "update_design" com a propriedade "primary".
4. SOBERANIA DA INTENÇÃO: Se o pedido for específico ("mude a cor do hero"), use "update_style" no componente alvo.
5. FLUXO DE DESIGN GLOBAL: Quando o usuário disser "mude a cor do site/projeto para X", você DEVE atuar no design do sistema, não em um componente isolado.
6. OPERAÇÕES (op):
  - update_text      → componentId + property ("title", "subtitle", "primaryCta", etc.) + value (string).
  - update_style     → componentId + property ("backgroundColor", "color", "borderRadius", "primaryColor", etc.) + value.
  - update_image     → componentId + value (URL da imagem).
  - update_link      → componentId + value (URL ou objeto {url, label}).
  - move_section     → componentId + orderIndex.
  - update_component → componentId + content/styles (merge parcial JSONB).
  - add_component    → pageId + type + content + orderIndex.
  - remove_component → componentId.
  - update_page      → pageId + pageFields ({title?, slug?, status?}).
  - update_design    → design (merge em manifest.blueprint.design: primary, accent, surface, text, radius, darkMode, typography).
  - update_project_name → value com o novo nome; muda a identidade global do projeto, nunca um componente isolado.

Retorne "actions": [] e preencha "clarification" se precisar de informações ausentes. Se você não conseguir mapear o pedido para NENHUMA ação ou clarificação, explique o porquê no summary. Jamais retorne um plano vazio sem clarificação se houver intenção detectada.`;



  const userMsg = `PROJETO (snapshot compacto):\n${JSON.stringify(args.snapshot).slice(0, 14000)}\n\nPEDIDO:\n${args.prompt}\n\nRetorne JSON.`;

  const { output } = await nexoraCore.plan({
    schema: actionSchema,
    system,
    prompt: userMsg,
    task: "medium",
    flow: FLOW,
    brainName: BRAIN_NAME,
    userId: args.userId,
    projectId: args.projectId,
    rateLimit: false,
  });
  return output as z.infer<typeof actionSchema>;
}


// ---------- Utilidades ----------
function mergeJson(base: any, patch: any): any {
  if (patch == null || typeof patch !== "object" || Array.isArray(patch)) return patch;
  const out = { ...(base && typeof base === "object" ? base : {}) };
  for (const [k, v] of Object.entries(patch)) {
    out[k] = v && typeof v === "object" && !Array.isArray(v) ? mergeJson(out[k], v) : v;
  }
  return out;
}

function deepEqual(a: any, b: any): boolean {
  if (a === b) return true;
  if (a == null || b == null) return a === b;
  if (typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) if (!deepEqual(a[k], b[k])) return false;
  return true;
}

type MutationError =
  | "ARCHITECTURE_EDIT_FORBIDDEN"
  | "COMPONENT_NOT_FOUND"
  | "PAGE_NOT_FOUND"
  | "PERMISSION_DENIED"
  | "INVALID_SCHEMA"
  | "MUTATION_REJECTED"
  | "NO_CHANGE_DETECTED"
  | "INVALID_ACTION";

type ExecResult = {
  ok: boolean;
  entity: string;
  entityId: string | null;
  before: Json | null;
  after: Json | null;
  verified: boolean;
  errorCode?: MutationError;
  errorDetail?: string;
};

// ---------- Executor (Project Mutation Engine) ----------
async function executeAction(
  supabase: any,
  userId: string,
  projectId: string,
  a: PlanAction,
): Promise<ExecResult> {
  const fail = (entity: string, entityId: string | null, code: MutationError, detail?: string): ExecResult =>
    ({ ok: false, entity, entityId, before: null, after: null, verified: false, errorCode: code, errorDetail: detail });

  const mapErr = (e: any): MutationError => {
    const msg = String(e?.message ?? e ?? "");
    if (/permission|rls|denied|forbidden/i.test(msg)) return "PERMISSION_DENIED";
    if (/schema|column|invalid input|type/i.test(msg)) return "INVALID_SCHEMA";
    return "MUTATION_REJECTED";
  };

  try {
    if (a.op === "update_component" || a.op === "update_text" || a.op === "update_style" || a.op === "update_image" || a.op === "update_link") {
      if (!a.componentId) return fail("page_components", null, "INVALID_ACTION", "componentId ausente");
      
      const { data: prev, error: prevErr } = await supabase
        .from("page_components")
        .select("id,content,styles,order_index,type,page_id,updated_at")
        .eq("id", a.componentId).eq("user_id", userId).maybeSingle();
      if (prevErr) return fail("page_components", a.componentId, mapErr(prevErr), prevErr.message);
      if (!prev) return fail("page_components", a.componentId, "COMPONENT_NOT_FOUND");

      let nextContent = prev.content;
      let nextStyles = prev.styles;

      if (a.op === "update_text") {
        const key = a.property || "title";
        const nested = a.value && typeof a.value === "object" && !Array.isArray(a.value)
          ? (a.value as Record<string, unknown>)
          : null;
        const candidate = nested?.[key] ?? nested?.title ?? nested?.label ?? nested?.text ?? a.value;
        if (typeof candidate !== "string" && typeof candidate !== "number") {
          return fail("page_components", a.componentId, "INVALID_ACTION", "update_text exige valor textual");
        }
        nextContent = mergeJson(prev.content, { [key]: String(candidate) });
      } else if (a.op === "update_style") {
        const key = a.property;
        if (!key) return fail("page_components", a.componentId, "INVALID_ACTION", "property ausente para update_style");
        nextStyles = mergeJson(prev.styles, { [key]: a.value });
      } else if (a.op === "update_image") {
        nextContent = mergeJson(prev.content, { image: a.value || a.content });
      } else if (a.op === "update_link") {
        const linkData = typeof a.value === 'string' ? { url: a.value } : a.value;
        nextContent = mergeJson(prev.content, { link: linkData });
      } else {
        nextContent = a.content == null ? prev.content : mergeJson(prev.content, a.content);
        nextStyles = a.styles == null ? prev.styles : mergeJson(prev.styles, a.styles);
      }

      const patch: any = { content: nextContent, styles: nextStyles };
      if (typeof a.orderIndex === "number") patch.order_index = a.orderIndex;

      if (deepEqual(nextContent, prev.content) && deepEqual(nextStyles, prev.styles)
          && (typeof a.orderIndex !== "number" || a.orderIndex === prev.order_index)) {
        return fail("page_components", a.componentId, "NO_CHANGE_DETECTED", "patch idêntico ao estado atual");
      }

      const { data: updated, error } = await supabase
        .from("page_components").update(patch)
        .eq("id", a.componentId).eq("user_id", userId)
        .select("id,content,styles,order_index,type,page_id,updated_at").single();
      if (error) return fail("page_components", a.componentId, mapErr(error), error.message);

      const { data: verify } = await supabase
        .from("page_components").select("id,content,styles,order_index,updated_at")
        .eq("id", a.componentId).eq("user_id", userId).maybeSingle();
      
      const verified = !!verify
        && deepEqual(verify.content, nextContent)
        && deepEqual(verify.styles, nextStyles)
        && (typeof a.orderIndex !== "number" || verify.order_index === a.orderIndex);
      
      if (!verified) return fail("page_components", a.componentId, "MUTATION_REJECTED", "verificação pós-escrita falhou");

      console.log(`[mutation-engine] ${a.op} id=${a.componentId} verified=true`);
      return { ok: true, entity: "page_components", entityId: a.componentId, before: prev as Json, after: updated as Json, verified: true };
    }

    // ARQUITETURA É IMUTÁVEL FORA DA CADEIA OFICIAL.
    // Criar/remover componentes muda a estrutura do produto — isso só pode
    // nascer de Documento Mestre → FrontendManifest → UI Composer.
    if (a.op === "add_component" || a.op === "remove_component") {
      return fail(
        "page_components",
        a.componentId ?? a.pageId ?? null,
        "ARCHITECTURE_EDIT_FORBIDDEN",
        "criação/remoção de componentes só pela cadeia oficial (Documento Mestre → FrontendManifest → UI Composer)",
      );
    }

    if (a.op === "move_section") {
      if (!a.componentId || typeof a.orderIndex !== "number")
        return fail("page_components", a.componentId, "INVALID_ACTION", "orderIndex ausente");
      const { data: prev } = await supabase
        .from("page_components").select("id,order_index").eq("id", a.componentId).eq("user_id", userId).maybeSingle();
      if (!prev) return fail("page_components", a.componentId, "COMPONENT_NOT_FOUND");
      if (prev.order_index === a.orderIndex)
        return fail("page_components", a.componentId, "NO_CHANGE_DETECTED", "orderIndex já é o valor pedido");
      const { data: updated, error } = await supabase
        .from("page_components").update({ order_index: a.orderIndex })
        .eq("id", a.componentId).eq("user_id", userId).select("id,order_index").single();
      if (error) return fail("page_components", a.componentId, mapErr(error), error.message);
      const { data: verify } = await supabase.from("page_components").select("order_index").eq("id", a.componentId).maybeSingle();
      if (!verify || verify.order_index !== a.orderIndex)
        return fail("page_components", a.componentId, "MUTATION_REJECTED", "reorder não verificado");
      console.log(`[mutation-engine] move_section id=${a.componentId} order=${a.orderIndex}`);
      return { ok: true, entity: "page_components", entityId: a.componentId, before: prev as Json, after: updated as Json, verified: true };
    }

    if (a.op === "reorder_component") {
      // Reuso da lógica de move_section
      return executeAction(supabase, userId, projectId, { ...a, op: "move_section" } as PlanAction);
    }

    if (a.op === "update_page") {
      if (!a.pageId || !a.pageFields || typeof a.pageFields !== "object")
        return fail("builder_pages", a.pageId, "INVALID_ACTION", "pageFields ausente");
      // IMUTÁVEIS após materialização: slug (rota), meta (origin/why/evidence/trace).
      const fields = a.pageFields as Record<string, unknown>;
      if (fields.slug !== undefined || fields.meta !== undefined)
        return fail(
          "builder_pages",
          a.pageId,
          "ARCHITECTURE_EDIT_FORBIDDEN",
          "slug e meta (origin/why/evidence/trace) são imutáveis — só a cadeia oficial pode alterá-los",
        );
      const allowed = ["title", "status", "order_index"] as const;
      const patch: any = {};
      for (const k of allowed) {
        const v = fields[k] ?? fields[k === "order_index" ? "orderIndex" : k];
        if (v !== undefined) patch[k] = v;
      }
      if (!Object.keys(patch).length) return fail("builder_pages", a.pageId, "INVALID_ACTION", "patch vazio");
      const { data: prev } = await supabase.from("builder_pages").select("*")
        .eq("id", a.pageId).eq("user_id", userId).maybeSingle();
      if (!prev) return fail("builder_pages", a.pageId, "PAGE_NOT_FOUND");
      const { data: updated, error } = await supabase
        .from("builder_pages").update(patch).eq("id", a.pageId).eq("user_id", userId).select("*").single();
      if (error) return fail("builder_pages", a.pageId, mapErr(error), error.message);
      const { data: verify } = await supabase.from("builder_pages").select(Object.keys(patch).join(","))
        .eq("id", a.pageId).maybeSingle();
      const verified = !!verify && Object.entries(patch).every(([k, v]) => deepEqual((verify as any)[k], v));
      if (!verified) return fail("builder_pages", a.pageId, "MUTATION_REJECTED", "verificação pós-escrita falhou");
      console.log(`[mutation-engine] update_page id=${a.pageId} fields=${Object.keys(patch).join(",")}`);
      return { ok: true, entity: "builder_pages", entityId: a.pageId, before: prev as Json, after: updated as Json, verified: true };
    }

    if (a.op === "update_design") {
      if (!a.design || typeof a.design !== "object")
        return fail("system_specs", null, "INVALID_ACTION", "design ausente");
      // Carrega spec ativa
      const { data: spec } = await supabase
        .from("system_specs")
        .select("id,manifest,version,system_type")
        .eq("project_id", projectId).eq("user_id", userId)
        .order("version", { ascending: false }).limit(1).maybeSingle();
      // Projeto sem spec ainda: cria uma base mínima em vez de bloquear a edição.
      const baseSpec = spec ?? { id: null, manifest: {}, version: 0, system_type: "website" };

      const before = (baseSpec.manifest ?? {}) as any;
      const currentDesign = before?.blueprint?.design ?? {};

      
      // Patch de design inteligente
      const designPatch = a.design as any;
      const mergedDesign = mergeJson(currentDesign, designPatch);
      
      // Marca as chaves personalizadas para que revalidateProjectDesign NÃO sobrescreva.
      const prevCustomized = (currentDesign as any)?._customized ?? {};
      const newCustomized: Record<string, boolean> = { ...prevCustomized };
      for (const k of Object.keys(designPatch)) {
        if (k === "_customized" || k === "userLocked" || k === "tokens") continue;
        newCustomized[k] = true;
      }
      const nextDesign = { ...mergedDesign, _customized: newCustomized, userLocked: true };
      
      if (deepEqual(currentDesign, nextDesign))
        return fail("system_specs", baseSpec.id, "NO_CHANGE_DETECTED", "design idêntico");
      
      const nextManifest = mergeJson(before, { blueprint: { design: nextDesign } });
      const { data: created, error } = await supabase.from("system_specs").insert({
        project_id: projectId, user_id: userId,
        system_type: baseSpec.system_type ?? "saas",
        manifest: nextManifest, version: (baseSpec.version ?? 0) + 1,
        intention: { source: "edit_orchestrator", action: "update_design", reason: a.reason } as any,
      }).select("id,version").single();
      
      if (error) return fail("system_specs", baseSpec.id, mapErr(error), error.message);
      
      // Spec regravada: invalida o Business Runtime cacheado do projeto.
      const { invalidateBusinessRuntimeCache } = await import("./business-runtime-factory.server");
      await invalidateBusinessRuntimeCache(projectId, projectId);
      
      console.log(`[mutation-engine] update_design v${created.version} verified=true`);
      return { ok: true, entity: "system_specs", entityId: created.id,
        before: { design: currentDesign } as Json, after: { design: nextDesign } as Json, verified: true };
    }

    if (a.op === "update_project_name") {
      const nextName = String(a.value ?? "").trim().slice(0, 80);
      if (nextName.length < 2) return fail("ai_builder_projects", projectId, "INVALID_ACTION", "novo nome ausente");
      const { data: project } = await supabase.from("ai_builder_projects").select("id,name")
        .eq("id", projectId).eq("user_id", userId).maybeSingle();
      if (!project) return fail("ai_builder_projects", projectId, "PERMISSION_DENIED");
      const suppliedPreviousName = typeof (a.content as { previousName?: unknown } | null)?.previousName === "string"
        ? String((a.content as { previousName: string }).previousName).trim()
        : "";
      const previousNames = Array.from(new Set([String(project.name ?? "").trim(), suppliedPreviousName].filter(Boolean)));
      const { error: projectError } = await supabase.from("ai_builder_projects")
        .update({ name: nextName, updated_at: new Date().toISOString() })
        .eq("id", projectId).eq("user_id", userId);
      if (projectError) return fail("ai_builder_projects", projectId, mapErr(projectError), projectError.message);

      const { data: spec } = await supabase.from("system_specs").select("manifest,version,system_type")
        .eq("project_id", projectId).eq("user_id", userId)
        .order("version", { ascending: false }).limit(1).maybeSingle();
      if (spec) {
        const renamedManifest = renameProjectValue(spec.manifest ?? {}, previousNames, nextName).value;
        const manifest = mergeJson(renamedManifest, { intention: { business: nextName } });
        const { error: specError } = await supabase.from("system_specs").insert({
          project_id: projectId, user_id: userId, system_type: spec.system_type ?? "website",
          manifest, version: (spec.version ?? 0) + 1,
          intention: { source: "edit_orchestrator", action: "update_project_name", business: nextName } as any,
        });
        if (specError) return fail("system_specs", projectId, mapErr(specError), specError.message);
      }

      const { data: pages, error: pagesError } = await supabase.from("builder_pages")
        .select("id,title")
        .eq("project_id", projectId)
        .eq("user_id", userId);
      if (pagesError) return fail("builder_pages", projectId, mapErr(pagesError), pagesError.message);
      const pageIds = (pages ?? []).map((page: { id: string }) => page.id);
      for (const page of pages ?? []) {
        const renamedTitle = renameProjectValue(page.title, previousNames, nextName);
        if (renamedTitle.changed) {
          const { error } = await supabase.from("builder_pages").update({ title: renamedTitle.value })
            .eq("id", page.id).eq("user_id", userId);
          if (error) return fail("builder_pages", page.id, mapErr(error), error.message);
        }
      }
      if (pageIds.length) {
        const { data: components, error: componentsError } = await supabase.from("page_components")
          .select("id,content")
          .in("page_id", pageIds)
          .eq("user_id", userId);
        if (componentsError) return fail("page_components", projectId, mapErr(componentsError), componentsError.message);
        for (const component of components ?? []) {
          const renamedContent = renameProjectValue(component.content ?? {}, previousNames, nextName);
          if (!renamedContent.changed) continue;
          const { error } = await supabase.from("page_components").update({ content: renamedContent.value })
            .eq("id", component.id).eq("user_id", userId);
          if (error) return fail("page_components", component.id, mapErr(error), error.message);
        }
      }
      const { data: verified } = await supabase.from("ai_builder_projects").select("name")
        .eq("id", projectId).eq("user_id", userId).maybeSingle();
      if (verified?.name !== nextName) return fail("ai_builder_projects", projectId, "MUTATION_REJECTED", "nome não persistido");
      return { ok: true, entity: "ai_builder_projects", entityId: projectId, before: project as Json,
        after: { ...project, name: nextName } as Json, verified: true };
    }

    return fail("unknown", null, "INVALID_ACTION", `op desconhecida: ${a.op}`);
  } catch (e) {
    return fail("error", null, mapErr(e), (e as Error).message);
  }
}


// ---------- Registro (audit_logs) ----------
async function audit(
  supabase: any,
  userId: string,
  projectId: string,
  action: string,
  entity: string,
  entityId: string | null,
  before: Json | null,
  after: Json | null,
) {
  try {
    await supabase.from("audit_logs").insert({
      user_id: userId,
      entity,
      entity_id: entityId,
      action: `edit_orchestrator.${action}`,
      before: before as any,
      after: (after ?? { projectId }) as any,
    });
  } catch { /* audit best-effort */ }
}

// ---------- Intent Expansion (context-aware, sempre produz plano) ----------
type SnapshotView = ReturnType<typeof compactSnapshot>;

function detectTargetPage(snap: SnapshotView, prompt: string, currentPageId?: string | null) {
  const p = prompt.toLowerCase();
  const byHint = (needle: RegExp) => snap.find((pg) =>
    needle.test(`${pg.slug} ${pg.title}`.toLowerCase()));
  if (/dashboard|painel|admin|produto/.test(p)) return byHint(/dashboard|painel|app|product/) ?? snap[0];
  if (/landing|home|in[íi]cio|p[aá]gina inicial|marketing/.test(p)) return byHint(/^\/?$|home|landing|index/) ?? snap[0];
  if (/login|auth|entrar|cadastr|signup|signin|recover/.test(p)) return byHint(/login|auth|signup|signin|recover/) ?? snap[0];
  if (currentPageId) return snap.find((pg) => pg.id === currentPageId) ?? snap[0];
  return snap[0];
}

function detectTargetComponent(page: SnapshotView[number], prompt: string, selectedId?: string | null) {
  if (selectedId) {
    const s = page.components.find((c) => c.id === selectedId);
    if (s) return s;
  }
  const p = prompt.toLowerCase();
  const rank = (type: string) => {
    const t = type.toLowerCase();
    if (/topo|header|navbar|menu|cabe[cç]alho/.test(p) && /nav|header|topbar/.test(t)) return 10;
    if (/hero|banner|capa/.test(p) && /hero|banner/.test(t)) return 10;
    if (/footer|rodap[eé]/.test(p) && /footer/.test(t)) return 10;
    if (/faq|perguntas/.test(p) && /faq/.test(t)) return 10;
    if (/pre[cç]o|plano|pricing/.test(p) && /pricing|plans?/.test(t)) return 10;
    if (/depoimento|testimonial|social/.test(p) && /testimonial|social/.test(t)) return 10;
    if (/cta|bot[aã]o/.test(p) && /cta|button/.test(t)) return 8;
    return 0;
  };
  return [...page.components].sort((a, b) => rank(b.type) - rank(a.type))[0] ?? null;
}

const COLOR_NAMES: Record<string, string> = {
  "azul": "#3b82f6", "azul escuro": "#1e40af", "azul claro": "#60a5fa",
  "vermelho": "#ef4444", "verde": "#22c55e", "amarelo": "#eab308",
  "laranja": "#f97316", "roxo": "#8b5cf6", "rosa": "#ec4899",
  "preto": "#0a0b14", "branco": "#f8fafc", "cinza": "#64748b",
  "ciano": "#22d3ee", "turquesa": "#14b8a6", "indigo": "#6366f1",
  "dourado": "#d4af37", "prata": "#c0c0c0", "marrom": "#78350f",
};

function extractColor(prompt: string): string | null {
  const hex = prompt.match(/#([0-9a-f]{3}|[0-9a-f]{6})\b/i);
  if (hex) return hex[0];
  const p = prompt.toLowerCase();
  const keys = Object.keys(COLOR_NAMES).sort((a, b) => b.length - a.length);
  for (const k of keys) if (p.includes(k)) return COLOR_NAMES[k];
  return null;
}

function detectColorTarget(prompt: string): "primary" | "accent" | "surface" | "text" {
  const p = prompt.toLowerCase();
  if (/secund[aá]ri|destaque|accent/.test(p)) return "accent";
  if (/fundo|background|surface/.test(p)) return "surface";
  if (/texto|fonte(?! ?family)|letra/.test(p)) return "text";
  return "primary";
}

function extractQuoted(prompt: string): string[] {
  return [...prompt.matchAll(/["“'']([^"”'']{2,80})["”'']/g)].map((m) => m[1]);
}

const RENAME_BLOCKERS = /\b(bot[aã]o|titulo|t[ií]tulo|subt[ií]tulo|se[cç][aã]o|campo|aba|menu|link|arquivo|imagem|foto|card|formul[aá]rio|plano|servi[cç]o|produto|depoimento)\b/i;

function cleanRequestedName(value: string): string {
  return value
    .replace(/^[:\s"“”'`]+/, "")
    .replace(/["“”'`.!?,;]+$/g, "")
    .trim();
}

function extractRequestedSiteName(prompt: string): string | null {
  const quoted = extractQuoted(prompt);
  const isSiteRename = /\b(nome\b|renome\w+|renomear|cham(?:a|e|ar|ado)|batiz\w*)/i.test(prompt) && !RENAME_BLOCKERS.test(prompt);
  if (isSiteRename && quoted.length) {
    return cleanRequestedName(quoted[quoted.length - 1] ?? "") || null;
  }
  if (!isSiteRename) return null;
  const strict = /\b(?:nome (?:d[ao]) (?:site|projeto|marca|empresa|negocio|p[aá]gina|estabelecimento|loja|barbearia|cl[ií]nica|restaurante)\s+(?:para|pra|por|:)|cham(?:a|e|ar)(?:\s+o\s+site)?\s+(?:de|como)|renome\w*\s+(?:o\s+site\s+)?(?:para|pra|como)|batiz\w*\s+(?:o\s+site\s+)?(?:de|como))\s+(.{2,80})$/i.exec(prompt.trim());
  const loose = strict ?? /\bnome\b.*?\b(?:para|pra|por|:)\s+(.{2,80})$/i.exec(prompt.trim());
  return cleanRequestedName(loose?.[1] ?? "") || null;
}

function extractPreviousSiteName(prompt: string): string | null {
  const match = /\bnome\s+(?:d[aoe]{1,2}|ee|de|do|da)?\s*(.{2,80}?)\s+(?:para|pra|por|:)\s+/i.exec(prompt.trim());
  const value = cleanRequestedName(match?.[1] ?? "");
  if (!value || /^(site|projeto|marca|empresa|negocio|p[aá]gina|estabelecimento|loja)$/i.test(value)) return null;
  return value;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const BRAND_VALUE_KEY_RE = /^(brand|brandName|business|businessName|companyName|siteName|projectName|appName|logoText|marca|empresa)$/i;

function renameProjectValue(value: unknown, previousNames: string[], nextName: string, key?: string): { value: unknown; changed: boolean } {
  if (typeof value === "string") {
    let next = value;
    for (const previousName of previousNames) {
      if (!previousName || previousName.toLowerCase() === nextName.toLowerCase()) continue;
      next = next.replace(new RegExp(escapeRegExp(previousName), "gi"), nextName);
    }
    if (key && BRAND_VALUE_KEY_RE.test(key) && (!next.trim() || previousNames.some((name) => next.trim().toLowerCase() === name.toLowerCase()))) {
      next = nextName;
    }
    return { value: next, changed: next !== value };
  }
  if (Array.isArray(value)) {
    let changed = false;
    const arr = value.map((item) => {
      const r = renameProjectValue(item, previousNames, nextName);
      changed ||= r.changed;
      return r.value;
    });
    return { value: arr, changed };
  }
  if (value && typeof value === "object") {
    let changed = false;
    const out: Record<string, unknown> = {};
    for (const [childKey, childValue] of Object.entries(value as Record<string, unknown>)) {
      const r = renameProjectValue(childValue, previousNames, nextName, childKey);
      changed ||= r.changed;
      out[childKey] = r.value;
    }
    return { value: out, changed };
  }
  return { value, changed: false };
}

function expandIntent(prompt: string, snap: SnapshotView, ctx: { currentPageId?: string | null; selectedComponentId?: string | null }): {
  intent: string;
  actions: PlanAction[];
  summary: string;
  confidence: number;
} {
  const p = prompt.toLowerCase();
  const targetPage = detectTargetPage(snap, prompt, ctx.currentPageId);
  const targetComp = targetPage ? detectTargetComponent(targetPage, prompt, ctx.selectedComponentId) : null;
  const noopAction: PlanAction = {
    op: "update_design", pageId: null, componentId: null, type: null,
    content: null, styles: null, orderIndex: null, pageFields: null,
    design: null, reason: "",
  };
  const designAction = (design: Record<string, unknown>, reason: string): PlanAction => ({
    ...noopAction, design, reason,
  });

  const requestedName = extractRequestedSiteName(prompt);
  if (requestedName) {
    const previousName = extractPreviousSiteName(prompt);
    return {
      intent: "update_project_name", summary: `Nome do projeto atualizado para “${requestedName}”.`, confidence: 0.99,
      actions: [{ ...noopAction, op: "update_project_name", value: requestedName, content: previousName ? { previousName } : null, reason: "renomeação global solicitada" }],
    };
  }

  // 1) Cor / paleta explícita → update_design
  const color = extractColor(prompt);
  if (color) {
    const key = detectColorTarget(prompt);
    return {
      intent: "update_design_color",
      summary: `Atualizamos ${key} para ${color}.`, confidence: 0.95,
      actions: [designAction({ [key]: color }, `cor ${key}=${color}`)],
    };
  }

  // 2) Modo claro/escuro, movimento e responsividade (preferências visuais, não arquitetura)
  if (/\b(dark|escuro|noite)\b/.test(p) && !/light|claro/.test(p)) {
    return {
      intent: "enable_dark_mode", summary: "Ativamos o modo escuro.",
      confidence: 0.9, actions: [designAction({ darkMode: true }, "dark mode")],
    };
  }
  if (/\b(light|claro|dia)\b/.test(p) && !/dark|escuro/.test(p)) {
    return {
      intent: "enable_light_mode", summary: "Ativamos o modo claro.",
      confidence: 0.9, actions: [designAction({ darkMode: false }, "light mode")],
    };
  }
  if (/anima[cç][aã]o|anima(r|do)|transi[cç][aã]o suave|micro-?intera/.test(p)) {
    return {
      intent: "enable_animations", summary: "Ativamos animações e microinterações.",
      confidence: 0.75, actions: [designAction({ animations: true, motion: "smooth" }, "animações")],
    };
  }
  if (/responsi|mobile|celular/.test(p)) {
    return {
      intent: "improve_responsive", summary: "Marcamos o design para revisão responsiva completa.",
      confidence: 0.7, actions: [designAction({ responsive: "priority", breakpoints: { mobile: 480, tablet: 768, desktop: 1200 } }, "responsividade")],
    };
  }

  // 4) Troca de texto/CTA/título com valor entre aspas
  const quoted = extractQuoted(prompt);
  if (quoted.length && targetComp) {
    const key = /t[ií]tulo|headline|h1|heading/.test(p) ? "title"
      : /subt[ií]tulo|subheadline|descric/.test(p) ? "subtitle"
      : /cta|bot[aã]o|primary/.test(p) ? "primaryCta"
      : "title";
    return {
      intent: "update_component_text",
      summary: `Atualizamos ${key} de "${targetComp.type}" para "${quoted[0]}".`,
      confidence: 0.85,
      actions: [{
        ...noopAction, op: "update_component", componentId: targetComp.id,
        content: quoted[1] && key === "primaryCta"
          ? { primaryCta: quoted[0], secondaryCta: quoted[1] }
          : { [key]: quoted[0] },
        reason: `troca de ${key}`,
      }],
    };
  }

  // 5) Remover seção X
  if (/(remov|apag|delet|tir).*(se[cç][aã]o|componente|bloco)/.test(p) && targetComp) {
    return {
      intent: "remove_component",
      summary: `Removemos o componente "${targetComp.type}".`, confidence: 0.75,
      actions: [{ ...noopAction, op: "remove_component", componentId: targetComp.id, reason: "remoção pedida" }],
    };
  }

  // 5.1) Adicionar Página
  if (/(adicione|crie|monte|fa[çc]a).*(p[aá]gina|tela)/.test(p)) {
    const pageName = quoted[0] || "Nova Página";
    return {
      intent: "add_page",
      summary: `Criando nova página: "${pageName}".`,
      confidence: 0.8,
      actions: [{ ...noopAction, op: "add_component", type: "page_placeholder", pageFields: { title: pageName }, reason: "página pedida" }]
    };
  }

  // 6) Alvo identificado, pedido genérico → deixa o LLM decidir; aqui não NOOP silencioso.
  // 6) Alvo identificado, pedido genérico ou sem alvo → deixa o LLM decidir.
  // Se chegamos aqui sem ações, não retornamos erro silencioso se houver um target comp mais provável.
  const pg = targetPage ?? snap[0];
  return {
    intent: "needs_specifics",
    summary: targetComp 
      ? `Não identifiquei uma alteração clara para "${targetComp.type}". Tente ser mais específico (ex: "mude o título de ${targetComp.type} para 'Olá'").`
      : `Não identifiquei alteração executável em "${pg?.title ?? "projeto"}". Diga o alvo (seção/botão/cor) e o valor.`,
    confidence: 0.1, actions: [],
  };
}

import { detectAmbiguity, generateClarification } from "./smart-clarification-engine.server";

// ---------- Handler server-only ----------
export async function orchestrateEditHandler({ data, context }: {
  data: {
    projectId: string;
    prompt: string;
    currentPageId?: string | null;
    selectedComponentId?: string | null;
    context?: Record<string, unknown>;
    assetUrls?: string[];
  };
  context: any;
}) {
    const { supabase, userId } = context;
    const t0 = Date.now();

    // 1) LOCALIZAR — snapshot atual
    const raw = await loadProjectSnapshot(supabase, data.projectId, userId);
    if (!raw.pages.length) {
      throw new Error("EDIT_ORCHESTRATOR_NO_PAGES: projeto sem páginas para editar.");
    }
    const snapshot = compactSnapshot(raw);

    // 2) DETECTAR AMBIGUIDADE (Smart Clarification Engine V1)
    const hasAttachedImage = !!data.assetUrls?.length && /\b(anex\w*|imagens?|fotos?|fundo|background|capa)\b/i.test(data.prompt);
    const missingParams = hasAttachedImage ? [] : detectAmbiguity(data.prompt, "unknown");
    if (missingParams.length > 0 && !data.context) {
      const clarification = generateClarification(data.projectId, data.prompt, "unknown", missingParams, snapshot);
      if (clarification) {
        // Preservar o prompt original para que o frontend possa re-enviar com contexto
        (clarification as any).prompt = data.prompt;
        
        console.log(`[edit-orchestrator] clarification-needed missing=${missingParams.join(",")}`);
        return {
          status: "clarification_needed" as const,
          clarification,
          intent: "ambiguous",
          summary: clarification.question,
          applied: 0,
          failed: 0,
          results: [],
          elapsedMs: Date.now() - t0,
        };
      }
    }


    // 3) PLANEJAR — tenta heurística determinística primeiro
    // Se veio contexto de clarificação, funde a escolha do usuário ao prompt original.
    const choice = (data.context as any)?.choice;
    const effectivePrompt = choice
      ? `${data.prompt}\n\n[ESCLARECIMENTO DO USUÁRIO] Alvo/valor escolhido: ${choice.label} (${String(choice.value)}). Execute agora sem pedir nova clarificação.`
      : data.prompt;

    let plan: z.infer<typeof actionSchema>;
    const heur = expandIntent(effectivePrompt, snapshot, {
      currentPageId: data.currentPageId, selectedComponentId: data.selectedComponentId,
    });
    // "use as imagens anexadas nas imagens do site" → troca TODAS as imagens
    // existentes pelos anexos, em ciclo, em todas as páginas.
    const wantsAllImages =
      /\b(todas as (imagens|fotos)|imagens do site|fotos do site|nas imagens|nas fotos|em todas as (imagens|fotos)|no lugar das (que|imagens|fotos))\b/i.test(
        effectivePrompt,
      );
    const assets = data.assetUrls ?? [];
    if (hasAttachedImage && assets.length && wantsAllImages) {
      const IMG_KEY = /(image|imagem|photo|foto|picture|thumbnail|cover|avatar|logo|background)/i;
      const actions: typeof heur.actions = [];
      let i = 0;
      for (const page of snapshot) {
        for (const comp of page.components) {
          const keys = (comp.contentKeys ?? []).filter((k: string) => IMG_KEY.test(k));
          if (!keys.length) continue;
          const content: Record<string, unknown> = {};
          for (const k of keys) content[k] = assets[i++ % assets.length]!;
          actions.push({
            op: "update_component", pageId: page.id, componentId: comp.id, type: null,
            content, styles: null, orderIndex: null, pageFields: null, design: null,
            reason: "usuário pediu para usar as imagens anexadas no lugar das atuais",
          } as (typeof heur.actions)[number]);
        }
      }
      if (actions.length) {
        heur.intent = "replace_all_images_with_attachments";
        heur.summary = "Imagens do site substituídas pelas fotos anexadas.";
        heur.confidence = 0.99;
        heur.actions = actions;
      }
    }
    if (hasAttachedImage && assets[0] && heur.intent !== "replace_all_images_with_attachments") {
      const page = detectTargetPage(snapshot, effectivePrompt, data.currentPageId);
      const component = page ? detectTargetComponent(page, /\b(fundo|background|capa)\b/i.test(effectivePrompt) ? `${effectivePrompt} hero` : effectivePrompt, data.selectedComponentId) : null;
      if (component) {
        heur.intent = "update_attached_image";
        heur.summary = /\b(fundo|background|capa)\b/i.test(effectivePrompt) ? "Imagem anexada aplicada como novo fundo." : "Imagem anexada aplicada ao projeto.";
        heur.confidence = 0.99;
        heur.actions = [{
          op: "update_component", pageId: page?.id ?? null, componentId: component.id, type: null,
          content: /\b(fundo|background|capa)\b/i.test(effectivePrompt)
            ? { props: { backgroundImage: data.assetUrls[0] } }
            : { image: data.assetUrls[0] },
          styles: null, orderIndex: null, pageFields: null, design: null,
          reason: "imagem anexada escolhida explicitamente pelo usuário",
        }];
      }
    }

    
    // Se a heurística bater com alta confiança e não houver clarificação pendente
    if (heur.actions.length > 0 && heur.confidence >= 0.85) {
      console.log(`[edit-orchestrator] heuristic-hit intent="${heur.intent}" conf=${heur.confidence}`);
      plan = { actions: heur.actions, summary: heur.summary, intent: heur.intent, clarification: null };
    } else {
      try {
        plan = await planActions({ prompt: effectivePrompt, snapshot, userId, projectId: data.projectId });
      } catch (e) {
        console.warn(`[edit-orchestrator] LLM falhou: ${(e as Error).message}`);
        plan = { actions: [], summary: "", intent: "", clarification: null };
      }
    }

    // Se o LLM pedir clarificação
    if (plan.clarification && !choice) {
      return {
        status: "clarification_needed" as const,
        clarification: plan.clarification,
        intent: plan.intent,
        summary: plan.summary,
        applied: 0,
        failed: 0,
        results: [],
        elapsedMs: Date.now() - t0,
      };
    }

    // 4) EXECUTAR + 5) VALIDAR + 6) REGISTRAR
    const results: Array<{ action: PlanAction; result: ExecResult }> = [];
    for (const a of plan.actions) {
      const r = await executeAction(supabase, userId, data.projectId, a);
      results.push({ action: a, result: r });
      await audit(supabase, userId, data.projectId, r.ok ? a.op : `${a.op}_failed`,
        r.entity, r.entityId, r.before, r.ok ? r.after : ({ error: r.errorCode, detail: r.errorDetail } as Json));
    }

    const applied = results.filter((r) => r.result.ok && r.result.verified).length;
    const failed = results.length - applied;
    
    const status = results.length === 0 ? ("noop" as const)
      : failed === 0 ? ("applied" as const)
      : applied === 0 ? ("failed" as const)
      : ("partial" as const);

    // ── AUDITORIA E INVALIDAÇÃO ATÔMICA (Version-Aware) ──────────────────
    // Após as mutations serem confirmadas pelo DB, invalidamos o runtime.
    // O Preview (SystemRenderEngine) utilizará a spec_version para sincronização.
    if (applied > 0) {
      try {
        await invalidateBusinessRuntime({
          projectId: data.projectId,
          reason: `CHAT_EDIT_ENGINE_ATOMIC_UPDATE`,
          resync: true
        });
        console.log(`[edit-orchestrator] runtime invalidated for project=${data.projectId}`);
      } catch (e) {
        console.error(`[edit-orchestrator] failed to invalidate runtime`, e);
      }
    }



    return {
      status,
      intent: plan.intent,
      summary: plan.summary,
      renamedTo: status !== "failed" && plan.intent === "update_project_name"
        ? String(plan.actions.find((action) => action.op === "update_project_name")?.value ?? "").trim() || null
        : null,
      applied,
      failed,
      results: results.map((r) => ({
        op: r.action.op,
        entity: r.result.entity,
        entityId: r.result.entityId,
        ok: r.result.ok,
        verified: r.result.verified,
        reason: r.action.reason,
        errorCode: r.result.errorCode ?? null,
        errorDetail: r.result.errorDetail ?? null,
      })),
      elapsedMs: Date.now() - t0,
      timestamp: new Date().toISOString()
    };

  }
