/**
 * NEXORA — ECOSSISTEMA DO CRIADOR DE PROJETOS (server functions).
 * Wrapper fino: apenas imports, tipos e declarações de server functions.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const projectInput = z.object({ projectId: z.string().uuid() });

/* ------------------------------------------------------------ visão geral */

export const getProjectEcosystem = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => projectInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertProjectOwner, ensureProjectSettings, computeIntegrity } = await import("./project-ecosystem.server");
    const db = supabaseAdmin as never as { from: (t: string) => any; rpc: any };
    const project = await assertProjectOwner(db, data.projectId, context.userId);
    const settings = await ensureProjectSettings(db, data.projectId, context.userId);
    const integrity = await computeIntegrity(db, data.projectId, project);

    const [{ data: commands }, { data: ledger }, { data: org }, { data: profile }] = await Promise.all([
      db.from("project_commands").select("status,changed_project,credits_used").eq("project_id", data.projectId),
      db.from("nexora_credit_ledger").select("delta,kind").eq("project_id", data.projectId),
      project.organization_id
        ? db.from("organizations").select("id,name,slug,owner_id").eq("id", project.organization_id).maybeSingle()
        : Promise.resolve({ data: null }),
      db.from("profiles").select("id,full_name,avatar_url,plan").eq("id", context.userId).maybeSingle(),
    ]);

    const cmds = (commands ?? []) as { status: string; changed_project: boolean; credits_used: number }[];
    const spent = ((ledger ?? []) as { delta: number }[]).filter((l) => l.delta < 0).reduce((a, l) => a - l.delta, 0);

    return {
      project,
      settings,
      integrity,
      owner: {
        userId: context.userId,
        email: (context.claims as { email?: string } | null)?.email ?? null,
        name: (profile as { full_name?: string } | null)?.full_name ?? null,
        avatarUrl: (profile as { avatar_url?: string } | null)?.avatar_url ?? null,
        plan: (profile as { plan?: string } | null)?.plan ?? "free",
      },
      workspace: org ?? null,
      commands: {
        total: cmds.length,
        completed: cmds.filter((c) => c.status === "COMPLETED").length,
        failed: cmds.filter((c) => c.status === "FAILED").length,
        changed: cmds.filter((c) => c.changed_project).length,
        creditsUsed: cmds.reduce((a, c) => a + (c.credits_used ?? 0), 0),
      },
      credits: { spentOnProject: spent, ledgerEntries: (ledger ?? []).length },
    };
  });

/* ------------------------------------------------------------ comandos */

export const listProjectCommands = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => projectInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertProjectOwner } = await import("./project-ecosystem.server");
    const db = supabaseAdmin as never as { from: (t: string) => any };
    await assertProjectOwner(db, data.projectId, context.userId);
    const { data: rows } = await db
      .from("project_commands")
      .select("*")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false })
      .limit(200);
    const { data: sets } = await db
      .from("project_change_sets")
      .select("*")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false })
      .limit(400);
    return { commands: rows ?? [], changeSets: sets ?? [] };
  });

/** Registra o comando do usuário (chat) — sem versão até existir alteração real. */
export const openProjectCommand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), content: z.string().min(1), intent: z.string().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertProjectOwner } = await import("./project-ecosystem.server");
    const db = supabaseAdmin as never as { from: (t: string) => any };
    const project = await assertProjectOwner(db, data.projectId, context.userId);
    const { data: row } = await db
      .from("project_commands")
      .insert({
        project_id: data.projectId,
        user_id: context.userId,
        organization_id: project.organization_id,
        content: data.content,
        intent: data.intent ?? null,
        status: "RUNNING",
      })
      .select("*")
      .maybeSingle();
    return { command: row };
  });

/** Fecha o comando com o resultado real. Cria change set + versão apenas se houve alteração. */
export const closeProjectCommand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        commandId: z.string().uuid(),
        projectId: z.string().uuid(),
        status: z.enum(["COMPLETED", "FAILED", "CANCELLED"]),
        changedProject: z.boolean().default(false),
        creditsUsed: z.number().int().min(0).default(0),
        versionId: z.string().uuid().nullable().optional(),
        versionNumber: z.number().int().nullable().optional(),
        agent: z.string().optional(),
        skillId: z.string().uuid().nullable().optional(),
        files: z.array(z.object({ path: z.string(), status: z.string() })).default([]),
        summary: z.record(z.string(), z.unknown()).default({}),
        error: z.string().nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertProjectOwner, recordAudit, ensureProjectSettings } = await import("./project-ecosystem.server");
    const db = supabaseAdmin as never as { from: (t: string) => any };
    const project = await assertProjectOwner(db, data.projectId, context.userId);

    await db
      .from("project_commands")
      .update({
        status: data.status,
        changed_project: data.changedProject,
        credits_used: data.creditsUsed,
        result_version_id: data.versionId ?? null,
        result_version_number: data.versionNumber ?? null,
        error: data.error ?? null,
        completed_at: new Date().toISOString(),
      })
      .eq("id", data.commandId)
      .eq("user_id", context.userId);

    let changeSetId: string | null = null;
    if (data.status === "COMPLETED" && data.changedProject) {
      const { data: cs } = await db
        .from("project_change_sets")
        .insert({
          project_id: data.projectId,
          user_id: context.userId,
          command_id: data.commandId,
          version_id: data.versionId ?? null,
          version_number: data.versionNumber ?? null,
          agent: data.agent ?? "nexora_editor",
          skill_id: data.skillId ?? null,
          files: data.files,
          summary: data.summary,
        })
        .select("id")
        .maybeSingle();
      changeSetId = (cs as { id?: string } | null)?.id ?? null;
    }

    await recordAudit(db, {
      projectId: data.projectId,
      organizationId: project.organization_id,
      userId: context.userId,
      action: "command.close",
      entity: "project_command",
      entityId: data.commandId,
      result: data.status === "COMPLETED" ? "ok" : "failed",
      metadata: { changedProject: data.changedProject, versionNumber: data.versionNumber ?? null },
    });

    const settings = (await ensureProjectSettings(db, data.projectId, context.userId)) as { auto_publish?: boolean };
    return {
      ok: true,
      changeSetId,
      createdVersion: data.status === "COMPLETED" && data.changedProject,
      autoPublish: Boolean(settings.auto_publish),
    };
  });

/* ------------------------------------------------------------ história / versões */

export const getProjectHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => projectInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertProjectOwner } = await import("./project-ecosystem.server");
    const db = supabaseAdmin as never as { from: (t: string) => any };
    const project = await assertProjectOwner(db, data.projectId, context.userId);

    const [{ data: versions }, { data: sets }, { data: cmds }, { data: builds }, { data: published }] = await Promise.all([
      db
        .from("ai_builder_versions")
        .select("id,version_number,prompt,created_at")
        .eq("project_id", data.projectId)
        .order("version_number", { ascending: false })
        .limit(100),
      db.from("project_change_sets").select("*").eq("project_id", data.projectId),
      db.from("project_commands").select("id,content,status,credits_used,created_at,result_version_id").eq("project_id", data.projectId),
      db.from("project_code_builds").select("id,build_version,status,file_count,created_at,spec_version").eq("project_id", data.projectId),
      db.from("published_sites").select("id,slug,is_published,updated_at").eq("project_id", data.projectId).maybeSingle(),
    ]);

    const setByVersion = new Map<string, any>();
    for (const s of (sets ?? []) as any[]) if (s.version_id) setByVersion.set(s.version_id, s);
    const cmdById = new Map<string, any>();
    for (const c of (cmds ?? []) as any[]) cmdById.set(c.id, c);

    const timeline = ((versions ?? []) as any[]).map((v) => {
      const cs = setByVersion.get(v.id) ?? null;
      const cmd = cs?.command_id ? cmdById.get(cs.command_id) : ((cmds ?? []) as any[]).find((c) => c.result_version_id === v.id) ?? null;
      return {
        id: v.id,
        versionNumber: v.version_number,
        createdAt: v.created_at,
        prompt: v.prompt,
        command: cmd ? { id: cmd.id, content: cmd.content, status: cmd.status, creditsUsed: cmd.credits_used } : null,
        changeSet: cs ? { id: cs.id, agent: cs.agent, skillId: cs.skill_id, files: cs.files, summary: cs.summary } : null,
        isCurrent: v.id === project.current_version_id,
        isPublished: v.id === project.published_version_id,
      };
    });

    return {
      timeline,
      builds: builds ?? [],
      published: published ?? null,
      currentVersionId: project.current_version_id,
      publishedVersionId: project.published_version_id,
      publishedVersionNumber: project.published_version_number,
      publishedAt: project.published_at,
    };
  });

export const getVersionDiff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), fromVersionId: z.string().uuid(), toVersionId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertProjectOwner } = await import("./project-ecosystem.server");
    const { diffText } = await import("./project-diff");
    const db = supabaseAdmin as never as { from: (t: string) => any };
    await assertProjectOwner(db, data.projectId, context.userId);
    const { data: rows } = await db
      .from("ai_builder_versions")
      .select("id,version_number,html")
      .eq("project_id", data.projectId)
      .in("id", [data.fromVersionId, data.toVersionId]);
    const from = ((rows ?? []) as any[]).find((r) => r.id === data.fromVersionId);
    const to = ((rows ?? []) as any[]).find((r) => r.id === data.toVersionId);
    if (!from || !to) throw new Error("VERSION_NOT_FOUND");
    const diff = diffText(String(from.html ?? ""), String(to.html ?? ""));
    return {
      from: { id: from.id, versionNumber: from.version_number },
      to: { id: to.id, versionNumber: to.version_number },
      ...diff,
    };
  });

/* ------------------------------------------------------------ arquivos */

export const getProjectFileTree = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => projectInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertProjectOwner } = await import("./project-ecosystem.server");
    const { diffFileSets } = await import("./project-diff");
    const db = supabaseAdmin as never as { from: (t: string) => any };
    await assertProjectOwner(db, data.projectId, context.userId);

    const { data: builds } = await db
      .from("project_code_builds")
      .select("id,build_version,status,created_at,file_count,total_bytes,generator_version")
      .eq("project_id", data.projectId)
      .order("build_version", { ascending: false })
      .limit(2);
    const [currentBuild, previousBuild] = (builds ?? []) as any[];
    if (!currentBuild) return { build: null, previousBuild: null, files: [] };

    const [{ data: currentFiles }, { data: prevFiles }] = await Promise.all([
      db.from("project_files").select("id,path,language,content,bytes,created_at").eq("build_id", currentBuild.id),
      previousBuild
        ? db.from("project_files").select("path,content").eq("build_id", previousBuild.id)
        : Promise.resolve({ data: [] }),
    ]);

    const statuses = new Map(
      diffFileSets((prevFiles ?? []) as any[], (currentFiles ?? []) as any[]).map((f) => [f.path, f]),
    );
    const { data: sets } = await db
      .from("project_change_sets")
      .select("id,command_id,agent,skill_id,files,created_at,version_number")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false })
      .limit(50);

    const originFor = (path: string) =>
      ((sets ?? []) as any[]).find((s) => Array.isArray(s.files) && s.files.some((f: any) => f?.path === path)) ?? null;

    const files = ((currentFiles ?? []) as any[]).map((f) => {
      const st = statuses.get(f.path);
      const origin = originFor(f.path);
      return {
        id: f.id,
        path: f.path,
        language: f.language,
        bytes: f.bytes,
        lines: String(f.content ?? "").split("\n").length,
        status: st?.status ?? "unchanged",
        added: st?.added ?? 0,
        removed: st?.removed ?? 0,
        updatedAt: f.created_at,
        origin: origin
          ? { changeSetId: origin.id, commandId: origin.command_id, agent: origin.agent, skillId: origin.skill_id, versionNumber: origin.version_number }
          : null,
      };
    });

    const removed = diffFileSets((prevFiles ?? []) as any[], (currentFiles ?? []) as any[]).filter((f) => f.status === "removed");

    return {
      build: currentBuild,
      previousBuild: previousBuild ?? null,
      files: files.sort((a, b) => a.path.localeCompare(b.path)),
      removedFiles: removed,
    };
  });

export const getProjectFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), fileId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertProjectOwner } = await import("./project-ecosystem.server");
    const db = supabaseAdmin as never as { from: (t: string) => any };
    await assertProjectOwner(db, data.projectId, context.userId);
    const { data: file } = await db
      .from("project_files")
      .select("id,path,language,content,bytes,build_version")
      .eq("id", data.fileId)
      .eq("project_id", data.projectId)
      .maybeSingle();
    if (!file) throw new Error("FILE_NOT_FOUND");
    return file;
  });

/* ------------------------------------------------------------ configurações */

export const updateProjectSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        projectId: z.string().uuid(),
        autoPublish: z.boolean().optional(),
        seo: z.record(z.string(), z.unknown()).optional(),
        preferences: z.record(z.string(), z.unknown()).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertProjectOwner, ensureProjectSettings, recordAudit } = await import("./project-ecosystem.server");
    const db = supabaseAdmin as never as { from: (t: string) => any };
    const project = await assertProjectOwner(db, data.projectId, context.userId);
    await ensureProjectSettings(db, data.projectId, context.userId);

    const patch: Record<string, unknown> = {};
    if (data.autoPublish !== undefined) patch.auto_publish = data.autoPublish;
    if (data.seo !== undefined) patch.seo = data.seo;
    if (data.preferences !== undefined) patch.preferences = data.preferences;

    const { data: row } = await db
      .from("project_settings")
      .update(patch)
      .eq("project_id", data.projectId)
      .select("*")
      .maybeSingle();

    await recordAudit(db, {
      projectId: data.projectId,
      organizationId: project.organization_id,
      userId: context.userId,
      action: "settings.update",
      entity: "project_settings",
      entityId: data.projectId,
      metadata: { keys: Object.keys(patch) },
    });
    return { settings: row };
  });

/* ------------------------------------------------------------ transferência */

export const lookupTransferTarget = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), email: z.string().email() }).parse(d))
  .handler(async ({ data, context }) => {
    const { assertProjectOwner } = await import("./project-ecosystem.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await assertProjectOwner(supabaseAdmin as never as { from: (t: string) => any }, data.projectId, context.userId);
    const supabase = context.supabase as unknown as {
      rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
    };
    const { data: result, error } = await supabase.rpc("nexora_lookup_transfer_target", { _email: data.email });
    if (error) throw new Error(`TRANSFER_LOOKUP_FAILED: ${error.message}`);
    const found = (result ?? { found: false }) as { found?: boolean; user_id?: string; email?: string };
    return { found: Boolean(found.found), userId: found.user_id ?? null, email: found.email ?? null };

  });

export const transferProjectOwnership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({ projectId: z.string().uuid(), email: z.string().email(), confirmProjectName: z.string().min(1) })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertProjectOwner } = await import("./project-ecosystem.server");
    const project = await assertProjectOwner(
      supabaseAdmin as never as { from: (t: string) => any },
      data.projectId,
      context.userId,
    );
    if (project.name.trim() !== data.confirmProjectName.trim()) {
      return { ok: false as const, reason: "CONFIRMATION_MISMATCH" };
    }
    // Só o servidor executa a transferência: o dono já foi conferido acima e a função recebe quem pediu.
    const { data: result, error } = await (supabaseAdmin as never as {
      rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
    }).rpc("nexora_transfer_project", {
      _project_id: data.projectId,
      _actor: context.userId,
      _to_email: data.email,
    });
    if (error) return { ok: false as const, reason: error.message };
    return (result ?? { ok: false, reason: "UNKNOWN" }) as { ok: boolean; reason?: string };
  });

export const listProjectTransfers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => projectInput.parse(d))
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as unknown as { from: (t: string) => any };
    const { data: rows } = await supabase
      .from("project_transfers")
      .select("*")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false })
      .limit(50);
    return { transfers: rows ?? [] };
  });

/* ------------------------------------------------------------ auditoria */

export const listProjectAudit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => projectInput.parse(d))
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as unknown as { from: (t: string) => any };
    const { data: rows } = await supabase
      .from("project_audit_events")
      .select("*")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false })
      .limit(200);
    return { events: rows ?? [] };
  });

/* ------------------------------------------------------------ habilidades */

export const listSkills = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const supabase = context.supabase as unknown as { from: (t: string) => any };
    const { data: rows } = await supabase.from("nexora_skills").select("*").order("created_at", { ascending: false });
    return { skills: rows ?? [] };
  });

export const importSkill = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ name: z.string().min(2).max(80), sourceUrl: z.string().url(), projectId: z.string().uuid().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const allowedHosts = ["raw.githubusercontent.com", "github.com", "api.github.com"];
    const url = new URL(data.sourceUrl);
    if (!allowedHosts.includes(url.hostname)) return { ok: false as const, reason: "ORIGEM_NAO_PERMITIDA" };

    const raw = url.hostname === "github.com"
      ? data.sourceUrl.replace("github.com", "raw.githubusercontent.com").replace("/blob/", "/")
      : data.sourceUrl;

    let body = "";
    try {
      const res = await fetch(raw, { headers: { accept: "text/plain" } });
      if (!res.ok) return { ok: false as const, reason: `IMPORT_HTTP_${res.status}` };
      body = (await res.text()).slice(0, 200_000);
    } catch {
      return { ok: false as const, reason: "IMPORT_FETCH_FAILED" };
    }

    const { analyseSkillManifest, recordAudit } = await import("./project-ecosystem.server");
    const analysis = analyseSkillManifest(body, data.sourceUrl);
    const supabase = context.supabase as unknown as { from: (t: string) => any };
    const { data: row, error } = await supabase
      .from("nexora_skills")
      .upsert(
        {
          user_id: context.userId,
          name: data.name,
          description: String((analysis.manifest as { description?: string }).description ?? "").slice(0, 500) || null,
          source: "github",
          source_url: data.sourceUrl,
          version: String((analysis.manifest as { version?: string }).version ?? "0.0.0"),
          permissions: analysis.permissions,
          tools: analysis.tools,
          dependencies: analysis.dependencies,
          manifest: analysis.manifest,
          status: analysis.status,
          validation: analysis.validation,
        },
        { onConflict: "user_id,name" },
      )
      .select("*")
      .maybeSingle();
    if (error) return { ok: false as const, reason: error.message };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await recordAudit(supabaseAdmin as never as { from: (t: string) => any }, {
      projectId: data.projectId ?? null,
      userId: context.userId,
      action: "skill.import",
      entity: "skill",
      entityId: (row as { id?: string } | null)?.id ?? null,
      result: analysis.status === "VALIDATED" ? "ok" : "quarantined",
      metadata: { sourceUrl: data.sourceUrl, risky: analysis.validation.risky },
    });

    return { ok: true as const, skill: row, status: analysis.status, risky: analysis.validation.risky };
  });

export const setSkillStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ skillId: z.string().uuid(), status: z.enum(["ACTIVE", "DISABLED"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as unknown as { from: (t: string) => any };
    const { data: skill } = await supabase.from("nexora_skills").select("id,status").eq("id", data.skillId).maybeSingle();
    if (!skill) return { ok: false as const, reason: "SKILL_NOT_FOUND" };
    if (data.status === "ACTIVE" && (skill as { status: string }).status === "QUARANTINED") {
      return { ok: false as const, reason: "SKILL_QUARANTINED" };
    }
    const { data: row } = await supabase
      .from("nexora_skills")
      .update({ status: data.status })
      .eq("id", data.skillId)
      .select("*")
      .maybeSingle();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { recordAudit } = await import("./project-ecosystem.server");
    await recordAudit(supabaseAdmin as never as { from: (t: string) => any }, {
      projectId: null,
      userId: context.userId,
      action: data.status === "ACTIVE" ? "skill.activate" : "skill.disable",
      entity: "skill",
      entityId: data.skillId,
    });
    return { ok: true as const, skill: row };
  });

/* ------------------------------------------------------------ busca */

export const searchProjectKnowledge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), query: z.string().min(2) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertProjectOwner } = await import("./project-ecosystem.server");
    const db = supabaseAdmin as never as { from: (t: string) => any };
    await assertProjectOwner(db, data.projectId, context.userId);
    const q = data.query.trim();
    const like = `%${q.replace(/[%_]/g, "")}%`;

    const [{ data: files }, { data: cmds }, { data: versions }] = await Promise.all([
      db.from("project_files").select("id,path,content,build_version").eq("project_id", data.projectId).ilike("content", like).limit(20),
      db.from("project_commands").select("id,content,status,created_at,result_version_number").eq("project_id", data.projectId).ilike("content", like).limit(20),
      db.from("ai_builder_versions").select("id,version_number,prompt,created_at").eq("project_id", data.projectId).ilike("prompt", like).limit(20),
    ]);

    const excerpt = (text: string) => {
      const idx = text.toLowerCase().indexOf(q.toLowerCase());
      if (idx < 0) return text.slice(0, 160);
      return text.slice(Math.max(0, idx - 80), idx + 120);
    };

    return {
      query: q,
      files: ((files ?? []) as any[]).map((f) => ({
        id: f.id,
        path: f.path,
        buildVersion: f.build_version,
        line: String(f.content ?? "").split("\n").findIndex((l) => l.toLowerCase().includes(q.toLowerCase())) + 1,
        excerpt: excerpt(String(f.content ?? "")),
      })),
      commands: ((cmds ?? []) as any[]).map((c) => ({
        id: c.id,
        content: c.content,
        status: c.status,
        createdAt: c.created_at,
        versionNumber: c.result_version_number,
      })),
      versions: ((versions ?? []) as any[]).map((v) => ({
        id: v.id,
        versionNumber: v.version_number,
        prompt: v.prompt,
        createdAt: v.created_at,
      })),
    };
  });
