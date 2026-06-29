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

    try {
      const { generateSystemSpec } = await import("./system-spec.server");
      const enrichedPrompt = `CATEGORIA OBRIGATÓRIA: ${data.category}\n\n${data.prompt}`;
      const spec = await generateSystemSpec(enrichedPrompt, context.userId, data.category);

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

      // seed
      if (spec.seed?.length) {
        const seedRows = spec.seed.flatMap((s) =>
          s.records.map((r, i) => {
            const { __state, ...data } = r as Record<string, unknown>;
            return {
              spec_id: specId, user_id: context.userId,
              entity_name: s.entity, data: data as never,
              state: (typeof __state === "string" ? __state : initialStateByEntity.get(s.entity)) ?? null,
              parent_id: null, order_index: i,
            };
          }),
        );
        if (seedRows.length) {
          const { error } = await context.supabase.from("system_records").insert(seedRows);
          if (error) throw error;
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

      await safeInsertBuilderMessage(context.supabase as never, {
        projectId: data.projectId,
        userId: context.userId,
        role: "assistant",
        content: `Projeto completo gerado: ${spec.systemType}. Criei entidades, telas, rotas, dados iniciais, fluxos e permissões.`,
      });

      return { specId, version, systemType: spec.systemType };
    } catch (error) {
      await safeInsertBuilderMessage(context.supabase as never, {
        projectId: data.projectId,
        userId: context.userId,
        role: "assistant",
        content: "A criação encontrou uma falha técnica antes de finalizar. Nenhum dado do briefing foi perdido; tente novamente.",
      });
      throw error;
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
    const [{ data: entities }, { data: states }, { data: flows }, { data: records }, rolesRes, permsRes] = await Promise.all([
      context.supabase.from("system_entities").select("*").eq("spec_id", spec.id).order("order_index"),
      context.supabase.from("system_states").select("*").eq("spec_id", spec.id),
      context.supabase.from("system_flows").select("*").eq("spec_id", spec.id),
      context.supabase.from("system_records").select("*").eq("spec_id", spec.id).order("order_index"),
      sb.from("system_roles").select("*").eq("spec_id", spec.id as string),
      sb.from("system_permissions").select("*").eq("spec_id", spec.id as string),
    ]);
    return {
      spec, entities: entities ?? [], states: states ?? [], flows: flows ?? [], records: records ?? [],
      roles: (rolesRes?.data ?? []) as Array<{ id: string; name: string; label: string | null; description: string | null; is_default: boolean }>,
      permissions: (permsRes?.data ?? []) as Array<{ id: string; role_name: string; entity_name: string; can_view: boolean; can_create: boolean; can_update: boolean; can_delete: boolean; can_transition: boolean }>,
    };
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
