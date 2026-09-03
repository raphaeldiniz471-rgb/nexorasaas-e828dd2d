import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * NEXORA — EVOLUÇÃO DO PROJETO PELO CHAT (código real).
 *
 * Lê a build corrente de `project_files`, aplica o pedido do usuário de forma
 * determinística, revalida (estrutura + paridade de API) e grava uma NOVA build
 * versionada. Falha explícita quando não há o que aplicar — nunca "sucesso" falso.
 */
export const editProjectCodeByChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), prompt: z.string().trim().min(2).max(2000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as {
      from: (t: string) => any;
      rpc: (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
    };

    const { data: project } = await db
      .from("ai_builder_projects")
      .select("id,name")
      .eq("id", data.projectId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!project) throw new Error("Projeto não encontrado.");

    const { data: build } = await db
      .from("project_code_builds")
      .select("id,build_version,spec_id,spec_version,generator_version,summary")
      .eq("project_id", data.projectId)
      .in("status", ["success", "superseded"])
      .order("build_version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!build) throw new Error("Gere o código do projeto antes de editar pelo chat.");

    const { data: fileRows } = await db
      .from("project_files")
      .select("path,language,content")
      .eq("build_id", build.id)
      .order("path", { ascending: true });
    const before = ((fileRows ?? []) as Array<{ path: string; language: string; content: string }>).map((f) => ({
      path: f.path,
      language: f.language as "ts" | "tsx" | "css" | "json" | "md",
      content: f.content,
    }));
    if (!before.length) throw new Error("A build atual não possui arquivos.");

    const { planCodeEdit, applyCodeEdit, validateCodeEdit } = await import("./code-chat-edit.server");

    const ops = planCodeEdit(data.prompt);
    if (!ops) {
      return {
        status: "clarify" as const,
        message:
          'Não identifiquei a alteração no código. Descreva assim: mude a cor primária para #2563eb, ou troque "Painel" por "Dashboard".',
        changes: [] as string[],
        buildVersion: Number(build.build_version),
      };
    }

    const outcome = applyCodeEdit(before, ops);
    if (outcome.applied === 0) {
      return {
        status: "not_applied" as const,
        message: `Nada foi alterado: ${outcome.rejected[0] ?? "pedido sem correspondência no código"}.`,
        changes: [] as string[],
        buildVersion: Number(build.build_version),
      };
    }

    validateCodeEdit(before, outcome.files);

    // Nova build versionada (histórico e rollback preservados).
    const { data: next } = await db.rpc("nexora_next_code_build_version", { _project_id: data.projectId });
    const buildVersion = typeof next === "number" ? next : Number(build.build_version) + 1;
    const totalBytes = outcome.files.reduce((acc, f) => acc + f.content.length, 0);

    // Operações acumuladas: garantem que uma REGERAÇÃO futura reaplique todas
    // as edições de chat em vez de sobrescrevê-las silenciosamente.
    const previousOps = Array.isArray((build.summary as Record<string, unknown> | null)?.["chatEditOps"])
      ? ((build.summary as Record<string, unknown>)["chatEditOps"] as unknown[])
      : [];
    const chatEditOps = [...previousOps, ...ops];

    const { data: newBuild, error: buildErr } = await db
      .from("project_code_builds")
      .insert({
        project_id: data.projectId,
        user_id: context.userId,
        spec_id: build.spec_id ?? null,
        spec_version: build.spec_version ?? null,
        build_version: buildVersion,
        status: "success",
        file_count: outcome.files.length,
        total_bytes: totalBytes,
        generator_version: String(build.generator_version ?? "nexora-semantic-codegen-v2"),
        summary: { source: "chat-edit", prompt: data.prompt.slice(0, 500), changes: outcome.changes, chatEditOps },
      })
      .select("id")
      .single();
    if (buildErr || !newBuild) throw new Error(`Falha ao versionar a edição: ${buildErr?.message ?? "desconhecida"}`);

    const rows = outcome.files.map((f) => ({
      project_id: data.projectId,
      user_id: context.userId,
      build_id: newBuild.id,
      build_version: buildVersion,
      path: f.path,
      language: f.language,
      content: f.content,
      bytes: f.content.length,
    }));
    for (let i = 0; i < rows.length; i += 40) {
      const { error } = await db.from("project_files").insert(rows.slice(i, i + 40));
      if (error) {
        await db
          .from("project_code_builds")
          .update({ status: "failed", failure_code: "CODEGEN_PERSISTENCE_FAILED", failure_detail: error.message })
          .eq("id", newBuild.id);
        throw new Error(`Falha ao persistir os arquivos editados: ${error.message}`);
      }
    }

    await db
      .from("project_code_builds")
      .update({ status: "superseded" })
      .eq("project_id", data.projectId)
      .eq("status", "success")
      .neq("id", newBuild.id);

    // PROJEÇÃO NO CONTRATO — o Preview lê `builder_pages`/`page_components`/
    // `system_specs`. Sem esta etapa a edição existiria apenas no código e a
    // tela continuaria antiga. Com ela, código e Preview convergem sempre.
    const { projectCodeEditToContract } = await import("./code-chat-edit-projection.server");
    const projection = await projectCodeEditToContract(db, data.projectId, ops);

    // Histórico visível no chat do projeto.
    await db.from("ai_builder_messages").insert([
      { project_id: data.projectId, user_id: context.userId, role: "user", content: data.prompt },
      {
        project_id: data.projectId,
        user_id: context.userId,
        role: "assistant",
        content: `✅ Código atualizado (build ${buildVersion}):\n${outcome.changes.map((c) => `• ${c}`).join("\n")}${
          projection.misses.length ? `\n⚠️ Não refletido no preview: ${projection.misses.join("; ")}` : ""
        }`,
      },
    ]);

    return {
      status: "applied" as const,
      message: `Código atualizado na build ${buildVersion}.`,
      changes: outcome.changes,
      rejected: outcome.rejected,
      previewSynced: projection.misses.length === 0,
      previewChanges: projection.details,
      previewMisses: projection.misses,
      buildVersion,
    };
  });
