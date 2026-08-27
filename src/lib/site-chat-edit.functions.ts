import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import {
  applyOps,
  buildPlannerPrompt,
  extractPlanJson,
  planDeterministic,
  SiteEditError,
  validateStructure,
  type EditOp,
} from "./site-chat-edit.server";

/**
 * NEXORA — EDIÇÃO DE SITE PELO CHAT.
 *
 * Substitui o "Editor do Site" manual: o dono descreve a mudança, o motor
 * aplica APENAS o pedido, grava uma nova versão e informa que é preciso
 * publicar para que o link público reflita a alteração.
 */
export const editSiteByChat = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        projectId: z.string().uuid(),
        prompt: z.string().trim().min(2).max(2000),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1) Posse + versão atual (fonte de verdade do site HTML).
    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,current_version_id")
      .eq("id", data.projectId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!project) throw new Error("Projeto não encontrado.");
    if (!project.current_version_id) throw new Error("Gere o site antes de editar pelo chat.");

    const { data: version } = await supabaseAdmin
      .from("ai_builder_versions")
      .select("id,html,version_number")
      .eq("id", project.current_version_id)
      .eq("project_id", project.id)
      .maybeSingle();
    const html = version?.html ?? "";
    if (html.length < 100) throw new Error("A versão atual do site está vazia.");

    // 2) Plano cirúrgico: heurística determinística primeiro, IA como fallback.
    let ops: EditOp[] | null = planDeterministic(data.prompt, html);
    let summary = "";
    let planner: "deterministic" | "ai" = "deterministic";

    if (!ops) {
      planner = "ai";
      const { aiGateway } = await import("@/lib/ai/gateway.server");
      const { system, user } = buildPlannerPrompt(data.prompt, html);
      const ask = async (extra?: string) => {
        const { text } = await aiGateway.generate({
          userId: context.userId,
          taskType: "medium",
          ruleCategory: "brain:site-chat-edit",
          brainName: "site_chat_edit_brain",
          flow: "site_edit",
          request: { system: extra ? `${system}\n${extra}` : system, prompt: user },
        });
        return (text ?? "").trim();
      };
      let raw = await ask();
      const readSummary = (r: string) => {
        try {
          return (
            (JSON.parse(r.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim()) as { summary?: string }).summary ?? ""
          );
        } catch {
          return "";
        }
      };
      summary = readSummary(raw);
      try {
        ops = extractPlanJson(raw);
      } catch {
        // Segunda tentativa com instrução corretiva: o modelo precisa devolver
        // pelo menos uma operação com nome EXATO da lista suportada.
        raw = await ask(
          'CORREÇÃO OBRIGATÓRIA: a resposta anterior não continha operações válidas. Responda somente {"summary":"...","operations":[...]} com pelo menos 1 operação e o campo "op" exatamente igual a um destes: replace_text, replace_html, replace_color, add_css, remove_block.',
        );
        summary = readSummary(raw) || summary;
        ops = extractPlanJson(raw);
      }
    }


    // 3) Contexto nativo: fotos do banco de mídia da Nexora (sem IA, sem chave externa do usuário).
    let images: string[] = [];
    if (ops.some((o) => o.op === "replace_image" || o.op === "add_section")) {
      try {
        const { pickBankImages } = await import("@/lib/media-bank.server");
        const bank = await pickBankImages({
          prompt: `${project.name ?? ""} ${data.prompt}`,
          seed: `${project.id}:${data.prompt}`,
          limit: 12,
        });
        images = bank.images.map((i) => i.url);
      } catch {
        images = [];
      }
    }

    // 4) Aplicação determinística + blindagem estrutural.
    const outcome = applyOps(html, ops, { name: project.name ?? undefined, images });
    if (outcome.applied === 0) {
      const reason = outcome.results.find((r) => !r.ok)?.detail ?? "nada correspondeu ao pedido";
      throw new SiteEditError("NOT_APPLIED", `Não consegui aplicar: ${reason}.`);
    }
    validateStructure(html, outcome.html, ops);


    // 4) Nova versão (histórico preservado, rollback possível).
    const { data: newVersionId, error } = await supabaseAdmin.rpc(
      "ai_builder_create_version" as never,
      {
        _user_id: context.userId,
        _project_id: project.id,
        _html: outcome.html,
        _prompt: data.prompt.slice(0, 500),
      } as never,
    );
    if (error) throw new Error(error.message);

    // 5) Verify-after-write: a versão ativa é realmente a nova?
    const { data: check } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("current_version_id")
      .eq("id", project.id)
      .maybeSingle();
    if (check?.current_version_id !== (newVersionId as string)) {
      throw new SiteEditError("PERSIST_FAILED", "A alteração não foi persistida. Tente novamente.");
    }

    // 6) O link público só muda depois de republicar.
    const { data: published } = await supabaseAdmin
      .from("published_sites")
      .select("slug")
      .eq("project_id", project.id)
      .eq("user_id", context.userId)
      .maybeSingle();

    const applied = outcome.results.filter((r) => r.ok).map((r) => r.detail);
    const finalSummary = summary || applied[0] || "Alteração aplicada.";

    // 7) Histórico do chat: o pedido e o resultado ficam visíveis para sempre.
    await supabaseAdmin.from("ai_builder_messages").insert([
      { project_id: project.id, user_id: context.userId, role: "user", content: data.prompt },
      {
        project_id: project.id,
        user_id: context.userId,
        role: "assistant",
        content: `✅ ${finalSummary}${applied.length > 1 ? `\n\n${applied.map((c) => `• ${c}`).join("\n")}` : ""}${
          published?.slug ? "\n\nPublique a atualização para o link público refletir a mudança." : ""
        }`,
      },
    ]);

    return {
      status: "applied" as const,
      planner,
      versionId: newVersionId as string,
      summary: finalSummary,
      changes: applied,
      rejected: outcome.results.filter((r) => !r.ok).map((r) => r.detail),
      publishRequired: !!published?.slug,
      publishedSlug: published?.slug ?? null,
    };
  });

