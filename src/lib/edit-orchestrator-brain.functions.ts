/**
 * NEXORA — EDIT ORCHESTRATOR BRAIN
 *
 * Cérebro especialista para edição de projetos existentes.
 * Fluxo: Entender → Localizar → Planejar → Executar → Validar → Registrar.
 *
 * Fonte única: builder_pages + page_components (JSONB).
 * Execução automática (sem confirmação). Registro em audit_logs.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { nexoraCore } from "@/lib/nexora-core.server";

const BRAIN_NAME = "NexoraEditOrchestratorBrain";
const FLOW = "editor.orchestrate";

type Json = Record<string, unknown>;
type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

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
    }),
  ),
  summary: z.string(),
  intent: z.string(),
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
  const system = `Você é o Nexora Edit Orchestrator Brain — um engenheiro de software que edita projetos existentes.
NUNCA responda com texto explicativo. Responda APENAS com JSON válido no schema.
Sua obrigação é PRODUZIR AÇÕES EXECUTÁVEIS. Nunca devolva actions=[] quando o pedido for uma alteração.

Regras de execução:
- Sempre use IDs REAIS do snapshot (pageId/componentId). Não invente.
- Se o pedido for vago ("mais profissional", "premium", "moderno"), traduza em ações concretas:
  * update_design com paleta refinada, tipografia e/ou darkMode.
  * update_component em hero/CTA principal com copy mais forte.
- op:
  - update_component → componentId + apenas os campos content/styles a alterar (merge parcial JSONB).
  - add_component    → pageId + type + content + orderIndex.
  - remove_component → componentId.
  - reorder_component→ componentId + orderIndex.
  - update_page      → pageId + pageFields ({title?, slug?, status?, meta?}).
  - update_design    → design (merge em manifest.blueprint.design: primary,accent,surface,text,radius,darkMode,typography).
- Preserve arquitetura Marketing → Auth → Product. Nunca remova landing/auth/dashboard.
- Faça o MENOR conjunto de ações possível para atender exatamente o pedido.
- Se o alvo for ambíguo mas o pedido for claro (ex: "troque o botão para 'Entrar'"), escolha o componente mais provável (nav/header/hero/cta) e execute.

Exemplos de saída (apenas formato):
{"actions":[{"op":"update_component","componentId":"<id>","content":{"primaryCta":"Começar grátis"},"reason":"pedido de troca de CTA","pageId":null,"type":null,"styles":null,"orderIndex":null,"pageFields":null,"design":null}],"summary":"CTA principal atualizado.","intent":"update_cta"}`;

  const userMsg = `PROJETO (snapshot compacto):\n${JSON.stringify(args.snapshot).slice(0, 14000)}\n\nPEDIDO:\n${args.prompt}\n\nRetorne JSON com pelo menos uma action executável.`;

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
    if (a.op === "update_component") {
      if (!a.componentId) return fail("page_components", null, "INVALID_ACTION", "componentId ausente");
      // PRE: capturar estado atual
      const { data: prev, error: prevErr } = await supabase
        .from("page_components")
        .select("id,content,styles,order_index,type,page_id,updated_at")
        .eq("id", a.componentId).eq("user_id", userId).maybeSingle();
      if (prevErr) return fail("page_components", a.componentId, mapErr(prevErr), prevErr.message);
      if (!prev) return fail("page_components", a.componentId, "COMPONENT_NOT_FOUND");

      const nextContent = a.content == null ? prev.content : mergeJson(prev.content, a.content);
      const nextStyles = a.styles == null ? prev.styles : mergeJson(prev.styles, a.styles);
      const patch: any = { content: nextContent, styles: nextStyles };
      if (typeof a.orderIndex === "number") patch.order_index = a.orderIndex;

      // Nada mudou?
      if (deepEqual(nextContent, prev.content) && deepEqual(nextStyles, prev.styles)
          && (typeof a.orderIndex !== "number" || a.orderIndex === prev.order_index)) {
        return fail("page_components", a.componentId, "NO_CHANGE_DETECTED", "patch idêntico ao estado atual");
      }

      // MUTATE
      const { data: updated, error } = await supabase
        .from("page_components").update(patch)
        .eq("id", a.componentId).eq("user_id", userId)
        .select("id,content,styles,order_index,type,page_id,updated_at").single();
      if (error) return fail("page_components", a.componentId, mapErr(error), error.message);

      // POST: reler e verificar
      const { data: verify } = await supabase
        .from("page_components").select("id,content,styles,order_index,updated_at")
        .eq("id", a.componentId).eq("user_id", userId).maybeSingle();
      const verified = !!verify
        && deepEqual(verify.content, nextContent)
        && deepEqual(verify.styles, nextStyles)
        && (typeof a.orderIndex !== "number" || verify.order_index === a.orderIndex);
      if (!verified) return fail("page_components", a.componentId, "MUTATION_REJECTED", "verificação pós-escrita falhou");

      console.log(`[mutation-engine] update_component id=${a.componentId} verified=true keys=${Object.keys(a.content ?? {}).join(",")}`);
      return { ok: true, entity: "page_components", entityId: a.componentId, before: prev as Json, after: updated as Json, verified: true };
    }

    if (a.op === "add_component") {
      if (!a.pageId || !a.type) return fail("page_components", null, "INVALID_ACTION", "pageId/type ausente");
      const { data: page } = await supabase
        .from("builder_pages").select("id").eq("id", a.pageId).eq("user_id", userId).maybeSingle();
      if (!page) return fail("builder_pages", a.pageId, "PAGE_NOT_FOUND");
      const { data: created, error } = await supabase
        .from("page_components").insert({
          page_id: a.pageId, user_id: userId, type: a.type,
          content: (a.content ?? {}) as any, styles: (a.styles ?? {}) as any,
          order_index: typeof a.orderIndex === "number" ? a.orderIndex : 999,
        }).select("id,content,styles,order_index,type,page_id").single();
      if (error) return fail("page_components", null, mapErr(error), error.message);
      // POST verify
      const { data: verify } = await supabase.from("page_components").select("id").eq("id", created.id).maybeSingle();
      if (!verify) return fail("page_components", created.id, "MUTATION_REJECTED", "insert não persistiu");
      console.log(`[mutation-engine] add_component id=${created.id} type=${a.type}`);
      return { ok: true, entity: "page_components", entityId: created.id, before: null, after: created as Json, verified: true };
    }

    if (a.op === "remove_component") {
      if (!a.componentId) return fail("page_components", null, "INVALID_ACTION", "componentId ausente");
      const { data: prev } = await supabase
        .from("page_components").select("*").eq("id", a.componentId).eq("user_id", userId).maybeSingle();
      if (!prev) return fail("page_components", a.componentId, "COMPONENT_NOT_FOUND");
      const { error } = await supabase.from("page_components").delete()
        .eq("id", a.componentId).eq("user_id", userId);
      if (error) return fail("page_components", a.componentId, mapErr(error), error.message);
      const { data: verify } = await supabase.from("page_components").select("id").eq("id", a.componentId).maybeSingle();
      if (verify) return fail("page_components", a.componentId, "MUTATION_REJECTED", "delete não persistiu");
      console.log(`[mutation-engine] remove_component id=${a.componentId} verified=true`);
      return { ok: true, entity: "page_components", entityId: a.componentId, before: prev as Json, after: null, verified: true };
    }

    if (a.op === "reorder_component") {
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
      console.log(`[mutation-engine] reorder_component id=${a.componentId} order=${a.orderIndex}`);
      return { ok: true, entity: "page_components", entityId: a.componentId, before: prev as Json, after: updated as Json, verified: true };
    }

    if (a.op === "update_page") {
      if (!a.pageId || !a.pageFields || typeof a.pageFields !== "object")
        return fail("builder_pages", a.pageId, "INVALID_ACTION", "pageFields ausente");
      const allowed = ["title", "slug", "status", "meta", "order_index"] as const;
      const patch: any = {};
      for (const k of allowed) {
        const v = (a.pageFields as any)[k] ?? (a.pageFields as any)[k === "order_index" ? "orderIndex" : k];
        if (v !== undefined) patch[k] = v;
      }
      if (!Object.keys(patch).length) return fail("builder_pages", a.pageId, "INVALID_ACTION", "patch vazio");
      const { data: prev } = await supabase.from("builder_pages").select("*")
        .eq("id", a.pageId).eq("user_id", userId).maybeSingle();
      if (!prev) return fail("builder_pages", a.pageId, "PAGE_NOT_FOUND");
      // merge meta se objeto
      if (patch.meta && typeof patch.meta === "object" && prev.meta && typeof prev.meta === "object") {
        patch.meta = mergeJson(prev.meta, patch.meta);
      }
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
      if (!spec) return fail("system_specs", null, "PAGE_NOT_FOUND", "spec ativa não encontrada");
      const before = (spec.manifest ?? {}) as any;
      const currentDesign = before?.blueprint?.design ?? {};
      const mergedDesign = mergeJson(currentDesign, a.design);
      // Marca as chaves personalizadas para que revalidateProjectDesign NÃO sobrescreva.
      const prevCustomized = (currentDesign as any)?._customized ?? {};
      const newCustomized: Record<string, boolean> = { ...prevCustomized };
      for (const k of Object.keys(a.design as Record<string, unknown>)) {
        if (k === "_customized" || k === "userLocked" || k === "tokens") continue;
        newCustomized[k] = true;
      }
      const nextDesign = { ...mergedDesign, _customized: newCustomized, userLocked: true };
      if (deepEqual(currentDesign, nextDesign))
        return fail("system_specs", spec.id, "NO_CHANGE_DETECTED", "design idêntico");
      const nextManifest = mergeJson(before, { blueprint: { design: nextDesign } });
      const { data: created, error } = await supabase.from("system_specs").insert({
        project_id: projectId, user_id: userId,
        system_type: spec.system_type ?? "saas",
        manifest: nextManifest, version: (spec.version ?? 0) + 1,
        intention: { source: "edit_orchestrator", action: "update_design" } as any,
      }).select("id,version").single();
      if (error) return fail("system_specs", spec.id, mapErr(error), error.message);
      console.log(`[mutation-engine] update_design v${created.version} keys=${Object.keys(a.design as any).join(",")}`);
      return { ok: true, entity: "system_specs", entityId: created.id,
        before: { design: currentDesign } as Json, after: { design: nextDesign } as Json, verified: true };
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

function detectComponentByHint(page: SnapshotView[number] | undefined, regex: RegExp) {
  return page?.components.find((c) => regex.test(c.type.toLowerCase()));
}

const PREMIUM_DESIGN = {
  primary: "#0a0b14", accent: "#d4af37", surface: "#f8fafc", text: "#0a0b14",
  radius: "16px", darkMode: true, typography: { heading: "Inter", body: "Inter" },
};
const MODERN_DESIGN = {
  primary: "#3b82f6", accent: "#22d3ee", surface: "#0f172a", text: "#f8fafc",
  radius: "12px", darkMode: true, typography: { heading: "Inter", body: "Inter" },
};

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

  // 2) Estilo global: premium/profissional/moderno/stripe/animações/dark
  if (/\b(premium|profissional|elegante|luxuos|sofisticad|stripe|apple)\b/.test(p)) {
    return {
      intent: "apply_premium_design", summary: "Aplicamos uma paleta premium (dourado + dark).",
      confidence: 0.8, actions: [designAction(PREMIUM_DESIGN, "estilo premium")],
    };
  }
  if (/\b(moderno|modern|clean|minimal|saas moderno)\b/.test(p)) {
    return {
      intent: "apply_modern_design", summary: "Aplicamos um design moderno (azul dark).",
      confidence: 0.8, actions: [designAction(MODERN_DESIGN, "estilo moderno")],
    };
  }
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

  // 3) Botões auth no topo
  if (/(coloc|adicion|p[oõ]e|inserir).*(login|entrar|criar conta|cadastr|autentica).*(topo|header|navbar)/.test(p)
      || /(login|entrar).*(topo|header|navbar)/.test(p)) {
    const nav = detectComponentByHint(targetPage, /nav|header|topbar/);
    if (nav) {
      return {
        intent: "add_auth_buttons_to_navbar",
        summary: "Adicionamos Entrar e Criar conta ao topo.", confidence: 0.9,
        actions: [{
          ...noopAction, op: "update_component", componentId: nav.id,
          content: { primaryCta: "Criar conta", secondaryCta: "Entrar",
            authButtons: [{ label: "Entrar", href: "/login" }, { label: "Criar conta", href: "/signup" }] },
          reason: "auth no topo",
        }],
      };
    }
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

  // 6) Alvo identificado, pedido genérico → deixa o LLM decidir; aqui não NOOP silencioso.
  const pg = targetPage ?? snap[0];
  return {
    intent: "needs_specifics",
    summary: `Não identifiquei alteração executável em "${pg?.title ?? "projeto"}". Diga o alvo (seção/botão/cor) e o valor.`,
    confidence: 0.1, actions: [],
  };
}

// ---------- Server fn pública ----------
export const orchestrateEdit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      projectId: z.string().uuid(),
      prompt: z.string().trim().min(1).max(4000),
      currentPageId: z.string().uuid().optional().nullable(),
      selectedComponentId: z.string().uuid().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const t0 = Date.now();

    // 1) LOCALIZAR — snapshot atual
    const raw = await loadProjectSnapshot(supabase, data.projectId, userId);
    if (!raw.pages.length) {
      throw new Error("EDIT_ORCHESTRATOR_NO_PAGES: projeto sem páginas para editar.");
    }
    const snapshot = compactSnapshot(raw);

    // 2) PLANEJAR — tenta heurística determinística primeiro (execução real, sem custo LLM)
    let plan: z.infer<typeof actionSchema>;
    const heur = expandIntent(data.prompt, snapshot, {
      currentPageId: data.currentPageId, selectedComponentId: data.selectedComponentId,
    });
    if (heur.actions.length > 0 && heur.confidence >= 0.7) {
      console.log(`[edit-orchestrator] heuristic-hit intent="${heur.intent}" conf=${heur.confidence}`);
      plan = { actions: heur.actions, summary: heur.summary, intent: heur.intent };
    } else {
      try {
        plan = await planActions({ prompt: data.prompt, snapshot, userId, projectId: data.projectId });
      } catch (e) {
        console.warn(`[edit-orchestrator] LLM falhou: ${(e as Error).message}`);
        plan = { actions: [], summary: "", intent: "" };
      }
      // fallback: heurística mesmo com confiança baixa
      if (!plan.actions?.length && heur.actions.length) {
        console.log(`[edit-orchestrator] heuristic-fallback intent="${heur.intent}"`);
        plan = { actions: heur.actions, summary: heur.summary, intent: heur.intent };
      } else if (plan.actions?.length) {
        console.log(`[edit-orchestrator] intent="${plan.intent}" actions=${plan.actions.length}`);
      }
    }

    // 3) EXECUTAR + 4) VALIDAR + 5) REGISTRAR
    const results: Array<{ action: PlanAction; result: ExecResult }> = [];
    for (const a of plan.actions) {
      console.log(`[edit-orchestrator] executing op=${a.op} target=${a.componentId ?? a.pageId ?? "-"}`);
      const r = await executeAction(supabase, userId, data.projectId, a);
      results.push({ action: a, result: r });
      console.log(`[edit-orchestrator] result ok=${r.ok} verified=${r.verified} err=${r.errorCode ?? "-"}`);
      await audit(supabase, userId, data.projectId, r.ok ? a.op : `${a.op}_failed`,
        r.entity, r.entityId, r.before, r.ok ? r.after : ({ error: r.errorCode, detail: r.errorDetail } as Json));
    }

    // Registro consolidado da intenção
    const applied = results.filter((r) => r.result.ok && r.result.verified).length;
    const failed = results.length - applied;
    await audit(
      supabase, userId, data.projectId, "orchestrate",
      "ai_builder_projects", data.projectId,
      { prompt: data.prompt } as Json,
      { intent: plan.intent, summary: plan.summary, actions: results.length, applied, failed, elapsedMs: Date.now() - t0 } as Json,
    );

    const status = results.length === 0 ? ("noop" as const)
      : failed === 0 ? ("applied" as const)
      : applied === 0 ? ("failed" as const)
      : ("partial" as const);

    return {
      status,
      intent: plan.intent,
      summary: plan.summary,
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
    };
  });

