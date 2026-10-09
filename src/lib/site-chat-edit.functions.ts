import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { normalizeSiteState, type PaletteLayer, type SiteState } from "./site-state";
import {
  applyOps,
  buildPlannerPrompt,
  extractPlanJson,
  planDeterministic,
  detectThemeEdit,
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
        /** contexto da sessão de edição (referências naturais: "essa seção") */
        sessionContext: z
          .object({
            lastSectionId: z.string().max(120).nullable().optional(),
            lastElementId: z.string().max(120).nullable().optional(),
          })
          .optional(),
        /** respostas de desambiguação: cláusula → alvos escolhidos */
        resolutions: z.record(z.string().max(400), z.array(z.string().max(120)).max(20)).optional(),
        /** elemento selecionado diretamente no editor (contexto visual) */
        selectedElementId: z.string().max(120).nullable().optional(),
        /** URLs já armazenadas das imagens anexadas nesta mensagem. */
        assetUrls: z.array(z.string().url().max(2000)).max(12).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1) Posse + versão atual (fonte de verdade do site HTML).
    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,source_prompt,current_version_id,site_state")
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
    const rawHtml = version?.html ?? "";
    if (rawHtml.length < 100) throw new Error("A versão atual do site está vazia.");

    /* 1.b) HISTÓRICO — "desfaz", "desfaz as últimas 3", "volta como estava",
     * "refaz". Restaurar é criar uma nova versão com o HTML anterior, para
     * que nada do histórico se perca. */
    const flatPrompt = data.prompt
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    const wantsUndo = /\b(desfaz|desfazer|desfaca|volta\w*|reverte\w*|como estava)\b/.test(flatPrompt);
    const wantsRedo = /\b(refaz|refazer|refaca)\b/.test(flatPrompt);
    if (wantsUndo || wantsRedo) {
      const steps = (() => {
        const n = /\b(\d{1,2})\s*(?:alterac\w*|mudanc\w*|vers\w*|passos?)\b/.exec(flatPrompt)?.[1];
        if (n) return Math.min(Number(n), 20);
        if (/\bultimas? tres|tres ultimas\b/.test(flatPrompt)) return 3;
        if (/\bultimas? duas|duas ultimas\b/.test(flatPrompt)) return 2;
        return 1;
      })();

      const { data: history } = await supabaseAdmin
        .from("ai_builder_versions")
        .select("id,html,version_number")
        .eq("project_id", project.id)
        .order("version_number", { ascending: false })
        .limit(40);
      const list = history ?? [];
      const currentIdx = list.findIndex((v) => v.id === project.current_version_id);
      const targetIdx = wantsUndo ? currentIdx + steps : currentIdx - steps;
      const target = targetIdx >= 0 ? list[targetIdx] : null;
      if (!target?.html) {
        throw new SiteEditError(
          "NOT_APPLIED",
          wantsUndo ? "Não há alteração anterior para desfazer." : "Não há alteração para refazer.",
        );
      }

      const { data: restoredId, error: restoreErr } = await supabaseAdmin.rpc(
        "ai_builder_create_version" as never,
        {
          _user_id: context.userId,
          _project_id: project.id,
          _html: target.html,
          _prompt: data.prompt.slice(0, 500),
        } as never,
      );
      if (restoreErr) throw new Error(restoreErr.message);

      const { data: pub } = await supabaseAdmin
        .from("published_sites")
        .select("slug")
        .eq("project_id", project.id)
        .eq("user_id", context.userId)
        .maybeSingle();

      const undoSummary = wantsUndo
        ? steps > 1
          ? `Desfiz as últimas ${steps} alterações.`
          : "Desfiz a última alteração."
        : "Refiz a alteração.";

      await supabaseAdmin.from("ai_builder_messages").insert([
        { project_id: project.id, user_id: context.userId, role: "user", content: data.prompt },
        { project_id: project.id, user_id: context.userId, role: "assistant", content: `✅ ${undoSummary}` },
      ]);

      return {
        status: "applied" as const,
        planner: "semantic" as const,
        versionId: restoredId as string | null,
        html: target.html,
        renamedTo: null as string | null,
        summary: undoSummary,
        changes: [undoSummary],
        rejected: [] as string[],
        publishRequired: !!pub?.slug,
        publishedSlug: pub?.slug ?? null,
        session: data.sessionContext ?? {},
        operations: [] as Array<{
          op: string;
          target: string;
          scope: string;
          property: string | null;
          confidence: number;
          reason: string;
        }>,
        actionLabel: undoSummary,
        questions: [] as Array<{
          clause: string;
          question: string;
          selection: "single" | "multi";
          destructive: boolean;
          options: Array<{ id: string; label: string }>;
        }>,
        prompt: data.prompt,
      };
    }


    /* 2) MAPA SEMÂNTICO + CHANGE ENGINE (V50).
     * O HTML ganha identidade persistente por seção/elemento e o pedido em
     * linguagem natural vira operações com alvo, escopo e confiança. */
    const { ensureSemanticIds } = await import("./nexora-edit/semantic-map.server");
    const { planSemanticChanges } = await import("./nexora-edit/intent-parser.server");
    const { compileChanges } = await import("./nexora-edit/change-engine.server");

    const html = ensureSemanticIds(rawHtml);
    const assetUrls = [...new Set(data.assetUrls ?? [])];
    const hasAssetIntent = assetUrls.length > 0 && /\b(anex\w*|imagem|imagens|foto|fotos|fundo|background|capa)\b/i.test(data.prompt);

    let ops: EditOp[] | null = null;
    let summary = "";
    let renamedTo: string | null = null;
    let planner: "semantic" | "deterministic" | "ai" = "semantic";

    let editSession: { lastSectionId?: string | null; lastElementId?: string | null } =
      data.sessionContext ?? {};
    let semanticChanges: Array<{
      op: string;
      target: string;
      scope: string;
      property: string | null;
      confidence: number;
      reason: string;
    }> = [];

    // MUTATE_TOKENS: cor/tema global é decidido antes de qualquer planner textual.
    const themeOp = detectThemeEdit(data.prompt);
    const siteState: SiteState = normalizeSiteState((project as { site_state?: unknown }).site_state);
    const paletteLayer = currentPaletteLayer(siteState, html);
    if (themeOp) {
      ops = [themeOp];
      planner = "deterministic";
      summary = "Atualizei a identidade de cores do site inteiro.";
    }
    const plan = themeOp ? null : planSemanticChanges(data.prompt, html, editSession, {
      resolutions: data.resolutions,
      selectedElementId: data.selectedElementId ?? null,
      brandName: project.name ?? null,
    });

    let pendingQuestions: Array<{
      clause: string;
      question: string;
      selection: "single" | "multi";
      destructive: boolean;
      options: Array<{ id: string; label: string }>;
    }> = [];
    if (plan) {
      pendingQuestions = plan.questions.map((q) => ({
        clause: q.clause,
        question: q.question,
        selection: q.selection,
        destructive: q.destructive,
        options: q.options.map((o) => ({ id: o.id, label: o.label })),
      }));
      const compiled = compileChanges(plan.map.html, plan.changes);
      if (compiled.ops.length) {
        ops = compiled.ops;
        summary = plan.label;
        editSession = plan.session;
        renamedTo =
          (plan.changes.find((c) => c.op === "UPDATE_SITE_NAME")?.new_value ?? null) || null;
        semanticChanges = plan.changes.map((c) => ({
          op: c.op,
          target: c.target.label,
          scope: c.affected_scope,
          property: c.property ?? null,
          confidence: c.confidence,
          reason: c.reason,
        }));
      }
    }

    // Um anexo explicitamente citado é um alvo inequívoco. Ele nunca deve ser
    // trocado por imagem do banco nem gerar a pergunta "qual imagem?".
    if (hasAssetIntent) {
      pendingQuestions = pendingQuestions.filter(
        (q) => !/\b(imagem|imagens|foto|fotos|fundo|background|capa)\b/i.test(q.clause),
      );
      if (!ops) ops = [];
      summary = /\b(fundo|background|capa)\b/i.test(data.prompt)
        ? "Imagem anexada aplicada como fundo do site."
        : "Imagem anexada aplicada ao site.";
    }


    /* DESAMBIGUAÇÃO: nada claro para aplicar, mas há alvos possíveis →
     * perguntamos no próprio chat, sem adivinhar e sem salvar nada. */
    if (!ops && pendingQuestions.length) {
      return {
        status: "needs_clarification" as const,
        planner: "semantic" as const,
        versionId: null as string | null,
        html: null as string | null,
        renamedTo: null as string | null,
        summary: pendingQuestions[0]!.question,

        changes: [] as string[],
        rejected: [] as string[],
        publishRequired: false,
        publishedSlug: null as string | null,
        session: editSession,
        operations: semanticChanges,
        actionLabel: "",
        questions: pendingQuestions,
        prompt: data.prompt,
      };
    }


    if (!ops) {
      planner = "deterministic";
      ops = planDeterministic(data.prompt, html);
    }

    /* 2.b) CÉREBRO UNIVERSAL — nenhuma regra reconheceu o pedido.
     * A Nexora lê a estrutura real do projeto e transforma a intenção em
     * operações concretas, ou faz UMA pergunta curta com opções reais. */
    if (!ops) {
      const { planWithUniversalBrain } = await import("./nexora-edit/universal-brain.server");
      const universal = await planWithUniversalBrain({
        prompt: data.prompt,
        map: plan?.map ?? (await import("./nexora-edit/semantic-map.server")).buildSemanticMap(html),
        brandName: project.name ?? null,
        userId: context.userId,
        projectId: project.id,
      });
      if (universal?.question) {
        pendingQuestions = [
          {
            clause: universal.question.clause,
            question: universal.question.question,
            selection: universal.question.selection,
            destructive: universal.question.destructive,
            options: universal.question.options.map((o) => ({ id: o.id, label: o.label })),
          },
        ];
        if (!universal.changes.length) return {
          status: "needs_clarification" as const,
          planner: "semantic" as const,
          versionId: null as string | null,
          html: null as string | null,
          renamedTo: null as string | null,
          summary: pendingQuestions[0]!.question,
          changes: [] as string[],
          rejected: [] as string[],
          publishRequired: false,
          publishedSlug: null as string | null,
          session: editSession,
          operations: semanticChanges,
          actionLabel: "",
          questions: pendingQuestions,
          prompt: data.prompt,
        };
      }
      if (universal?.changes.length) {
        const compiled = compileChanges(html, universal.changes);
        if (compiled.ops.length) {
          planner = "ai";
          ops = compiled.ops;
          summary = universal.summary || compiled.descriptions[0] || "Alteração aplicada.";
          renamedTo =
            (universal.changes.find((c) => c.op === "UPDATE_SITE_NAME")?.new_value ?? null) || null;
          semanticChanges = universal.changes.map((c) => ({
            op: c.op,
            target: c.target.label,
            scope: c.affected_scope,
            property: c.property ?? null,
            confidence: c.confidence,
            reason: c.reason,
          }));
        }
      }
    }



    // CREDIT ENGINE CENTRAL — o planejamento por IA só roda com reserva aprovada.
    let chatEditOperationId: string | null = null;
    if (!ops) {
      const { OPERATION } = await import("@/lib/credit-engine/policy");
      const { reserveCredits, buildIdempotencyKey } = await import("@/lib/credit-engine/engine.server");
      const reservation = await reserveCredits({
        userId: context.userId,
        operation: OPERATION.SIMPLE_CHANGE,
        idempotencyKey: buildIdempotencyKey([
          "chat-edit",
          project.id,
          version?.version_number ?? 0,
          data.prompt.slice(0, 80),
        ]),
        projectId: project.id,
        correlationId: `chat-edit:${project.id}:${Date.now()}`,
        metadata: { surface: "site-chat-edit" },
      });
      if (!reservation.ok) throw new Error(reservation.message);
      chatEditOperationId = reservation.operationId;
    }
    // Falhas após a reserva devolvem os créditos na hora.
    const releaseHeld = async () => {
      if (!chatEditOperationId) return;
      const { releaseCredits } = await import("@/lib/credit-engine/engine.server");
      await releaseCredits(chatEditOperationId, "chat_edit_failed").catch(() => {});
      chatEditOperationId = null;
    };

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
    if (!assetUrls.length && ops.some((o) => o.op === "replace_image" || o.op === "add_section")) {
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

    /* ══════════ V7 — CHAT EDIT VISUAL SOVEREIGNTY ══════════
     * Nenhuma edição visual escapa do CanonicalVisualPlan:
     *   INTENT → PLANO → TOKENS → RENDER → GATE → BYPASS CHECK → PERSIST
     */
    const { classifyEditIntent, isVisualIntent } = await import("@/lib/chat-edit/edit-intent");
    const { sanitizeCssPatch } = await import("@/lib/chat-edit/protected-properties");
    const {
      resolveVisualChange,
      applyTokenCssToHtml,
      runEditFidelityGate,
      detectVisualAuthorityViolations,
    } = await import("@/lib/chat-edit/visual-authority");
    const { loadCanonicalEditContext, persistChatEditVisualState } = await import(
      "@/lib/chat-edit/canonical-context.server"
    );

    const intent = classifyEditIntent(data.prompt);
    const canonical = await loadCanonicalEditContext({
      projectId: project.id,
      userId: context.userId,
      projectName: project.name,
      sourcePrompt: (project as { source_prompt?: string | null }).source_prompt ?? null,
    });

    // 4.a) PATCH VISUAL ARBITRÁRIO PROIBIDO (projetos modernos):
    // propriedades de identidade só mudam via plano/tokens.
    const blockedCssProperties: string[] = [];
    if (!canonical.legacy) {
      ops = ops
        .map((op) => {
          if (op.op !== "add_css") return op;
          const clean = sanitizeCssPatch(op.css ?? "");
          for (const b of clean.blocked) blockedCssProperties.push(`${b.property}@${b.selector}`);
          return clean.css ? { ...op, css: clean.css } : null;
        })
        .filter(Boolean) as EditOp[];
    }

    // 4.b) MUDANÇA VISUAL → NOVA VERSÃO DO PLANO + NOVOS TOKENS.
    const visual = isVisualIntent(intent) || blockedCssProperties.length > 0;
    const resolution =
      visual && !canonical.legacy
        ? resolveVisualChange({
            prompt: data.prompt,
            intent,
            tokens: canonical.tokens,
            constraints: canonical.constraints,
          })
        : null;

    // 4.c) Aplicação determinística + blindagem estrutural.
    let outcome = applyOps(html, ops, { name: project.name ?? undefined, images: assetUrls.length ? assetUrls : images, paletteLayer });
    if (hasAssetIntent) {
      const { applyUserAssetsToHtml } = await import("./user-assets");
      const withAssets = applyUserAssetsToHtml(outcome.html, data.prompt, assetUrls);
      if (withAssets !== outcome.html) {
        outcome = {
          ...outcome,
          html: withAssets,
          applied: outcome.applied + 1,
          changedChars: Math.abs(withAssets.length - html.length),
          results: [
            ...outcome.results,
            { op: "replace_image" as const, ok: true, detail: summary },
          ],
        };
      }
    }
    if (outcome.applied === 0 && !resolution?.changed) {
      const reason =
        blockedCssProperties.length > 0
          ? `a mudança visual pedida (${blockedCssProperties.join(", ")}) contraria as restrições visuais do projeto`
          : (outcome.results.find((r) => !r.ok)?.detail ?? "nada correspondeu ao pedido");
      await releaseHeld();
      throw new SiteEditError("NOT_APPLIED", `Não consegui aplicar: ${reason}.`);
    }
    validateStructure(html, outcome.html, ops);

    let editedHtml = outcome.html;
    let planVersionAfter = canonical.planVersion;
    let visualFingerprintAfter = canonical.visualFingerprint;
    let fidelityScore: number | null = null;
    let fidelityViolations: string[] = [];
    let repairAttempts = 0;

    if (resolution?.changed) {
      // RENDER: tokens são o ÚNICO canal por onde a direção vira CSS.
      editedHtml = applyTokenCssToHtml(editedHtml, resolution.tokens);
      planVersionAfter = canonical.planVersion + 1;
      visualFingerprintAfter = resolution.tokenFingerprintAfter;
    }

    if (!/data-app="/.test(html) && !canonical.legacy && visual && !themeOp) {
      const activeTokens = resolution?.tokens ?? canonical.tokens;
      const activeConstraints = resolution?.constraints ?? canonical.constraints;
      const gate = runEditFidelityGate(editedHtml, activeTokens, activeConstraints);
      editedHtml = gate.html;
      repairAttempts = gate.repairAttempts;
      fidelityScore = gate.report.score;
      fidelityViolations = gate.report.violations.map((v) => v.code);
      if (gate.blocked) {
        await releaseHeld();
        throw new SiteEditError(
          "VISUAL_FIDELITY_BLOCKED",
          `A alteração violaria a identidade visual do projeto (${fidelityViolations.join(", ")}). Nada foi salvo.`,
        );
      }

      // BYPASS DETECTOR: DOM alterado sem token correspondente é proibido.
      const authorityViolations = detectVisualAuthorityViolations({
        htmlBefore: html,
        htmlAfter: editedHtml,
        tokensBefore: canonical.tokens,
        tokensAfter: activeTokens,
      });
      if (authorityViolations.length) {
        console.warn("[chat-edit][visualAuthorityViolations]", {
          projectId: project.id,
          violations: authorityViolations,
        });
        await releaseHeld();
        throw new SiteEditError(
          "VISUAL_AUTHORITY_VIOLATION",
          `Alteração bloqueada: ${authorityViolations.map((v) => v.dimension).join(", ")} mudaria no site sem passar pela direção visual do projeto.`,
        );
      }
    }

    outcome = { ...outcome, html: editedHtml };

    // REGRESSION GUARD no HTML (vale também para sites legados).
    {
      const { classifyMutation, htmlRegressionGuard } = await import("./site-state/mutations");
      const drift = themeOp || renamedTo || /data-app="/.test(html) ? [] : htmlRegressionGuard(html, outcome.html, classifyMutation(data.prompt)?.intent);
      if (drift.length) {
        console.warn("[chat-edit][regressionGuard]", { projectId: project.id, drift });
        await releaseHeld();
        throw new SiteEditError("NOT_APPLIED", "Alteração bloqueada: partes do site fora do seu pedido seriam modificadas. Nada foi salvo.");
      }
    }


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
    if (error) { await releaseHeld(); throw new Error(error.message); }

    // Motor semântico: a intenção classificada vira mutação no Site State
    // (overrides explícitos + histórico auditável), validada pelo Regression Guard.
    {
      const { classifyMutation, applyMutation } = await import("./site-state/mutations");
      let nextState: SiteState = siteState;
      const mutation = themeOp && themeOp.op === "set_palette"
        ? { intent: "MUTATE_TOKENS" as const, target: "design.tokens", operation: "set_palette", layer: themeOp.layer }
        : renamedTo
          ? { intent: "MUTATE_BRAND_NAME" as const, target: "brand.name", operation: "set_brand", value: renamedTo }
          : classifyMutation(data.prompt);
      let record: unknown = null;
      if (mutation && mutation.intent !== "GLOBAL_REGENERATION" && mutation.intent !== "REGENERATE_SECTION") {
        try {
          const r = applyMutation(siteState, mutation);
          nextState = r.state;
          record = r.record;
        } catch (e) {
          // Site legado sem árvore: persiste ao menos a decisão explícita.
          const ov = { ...siteState.user_explicit_overrides };
          if (mutation.intent === "MUTATE_TOKENS") Object.assign(ov, mutation.layer);
          if (mutation.intent === "MUTATE_BRAND_NAME") ov.brand_name = mutation.value;
          if (mutation.intent === "MUTATE_NODE_TEXT" && mutation.value) ov.node_overrides = { ...(ov.node_overrides ?? {}), [mutation.target]: mutation.value };
          nextState = { ...siteState, user_explicit_overrides: ov };
          record = { ...mutation, validation: { ok: true, drift: [], note: (e as Error).message } };
        }
      }
      if (record) {
        const log = Array.isArray((nextState as { mutation_log?: unknown[] }).mutation_log) ? (nextState as unknown as { mutation_log: unknown[] }).mutation_log : [];
        const persisted = { ...nextState, updated_at: new Date().toISOString(), mutation_log: [...log, { ...(record as object), version_id: newVersionId, at: new Date().toISOString() }].slice(-50) };
        await supabaseAdmin.from("ai_builder_projects").update({ site_state: persisted } as never).eq("id", project.id).eq("user_id", context.userId);
        await supabaseAdmin.from("ai_builder_versions").update({ site_state: persisted } as never).eq("id", newVersionId as string);
      }
    }

    if (resolution?.changed) {
      await persistChatEditVisualState({
        userId: context.userId,
        projectId: project.id,
        versionId: newVersionId as string,
        context: canonical,
        tokens: resolution.tokens,
        constraints: resolution.constraints,
        planVersion: planVersionAfter,
        visualFingerprint: visualFingerprintAfter,
        fidelityScore,
        editPrompt: data.prompt,
      });
    }

    console.log("[chat-edit][telemetry]", {
      chatEditId: `ce_${(newVersionId as string).slice(0, 8)}`,
      projectId: project.id,
      planId: canonical.planId,
      planVersionBefore: canonical.planVersion,
      planVersionAfter,
      visualFingerprintBefore: canonical.visualFingerprint,
      visualFingerprintAfter,
      tokenFingerprintBefore: resolution?.tokenFingerprintBefore ?? canonical.tokens.fingerprint,
      tokenFingerprintAfter: resolution?.tokenFingerprintAfter ?? canonical.tokens.fingerprint,
      editType: intent.type,
      changedDimensions: resolution?.changedDimensions ?? [],
      constraintsApplied: canonical.constraints.tokens.map((t) => `${t.dimension}:${t.value}:${t.polarity}`),
      constraintConflicts: resolution?.conflicts ?? [],
      repairAttempts,
      regenerationAttempts: 0,
      fidelityScore,
      violations: fidelityViolations,
      visualAuthorityViolations: [],
      blockedCssProperties,
      legacy: canonical.legacy,
    });

    // 5) Verify-after-write: a versão ativa é realmente a nova?
    const { data: check } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("current_version_id")
      .eq("id", project.id)
      .maybeSingle();
    if (check?.current_version_id !== (newVersionId as string)) {
      await releaseHeld();
      throw new SiteEditError("PERSIST_FAILED", "A alteração não foi persistida. Tente novamente.");
    }
    const { data: savedVersion } = await supabaseAdmin
      .from("ai_builder_versions")
      .select("version_number")
      .eq("id", newVersionId as string)
      .maybeSingle();

    // 5b) Renomear o site também renomeia o projeto (nome vale para tudo).
    if (renamedTo) {
      await supabaseAdmin
        .from("ai_builder_projects")
        .update({ name: renamedTo.slice(0, 80) })
        .eq("id", project.id)
        .eq("user_id", context.userId);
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


    // Confirma o consumo: a edição gerou uma nova versão real do site.
    if (chatEditOperationId) {
      const { confirmCredits } = await import("@/lib/credit-engine/engine.server");
      await confirmCredits(chatEditOperationId, { aiReference: (newVersionId as string | null) ?? null });
    }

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
      versionId: newVersionId as string | null,
      versionNumber: savedVersion?.version_number ?? null,
      /** HTML já atualizado — o preview troca na hora, sem esperar refetch */
      html: outcome.html,
      renamedTo,
      summary: finalSummary,

      changes: applied,
      rejected: outcome.results.filter((r) => !r.ok).map((r) => r.detail),
      publishRequired: !!published?.slug,
      publishedSlug: published?.slug ?? null,
      /** contexto para as próximas frases ("essa seção", "esse botão") */
      session: editSession,
      /** operações semânticas agrupadas como UMA ação lógica (undo/redo) */
      operations: semanticChanges,
      actionLabel: summary,
      /** cláusulas ambíguas que ainda precisam de definição do alvo */
      questions: pendingQuestions,
      prompt: data.prompt,
    };

  });


/** Camada de cor vigente: Site State; para sites legados, lê o bloco canônico/tokens do HTML. */
function currentPaletteLayer(state: SiteState, html: string): PaletteLayer {
  for (const l of [state.user_explicit_overrides, state.project_settings, state.ai_generated_state]) {
    if (l.primary_color) return { primary_color: l.primary_color, theme_mode: l.theme_mode, accent_color: l.accent_color, background_color: l.background_color, minimal: l.minimal };
  }
  const primary = html.match(/id="nexora-palette"[^>]*data-primary="(#[0-9A-Fa-f]{6})"/)?.[1]
    ?? html.match(/--nx-accent:\s*(#[0-9A-Fa-f]{6})/)?.[1]
    ?? html.match(/--accent:\s*(#[0-9A-Fa-f]{6})/)?.[1];
  const mode = html.match(/id="nexora-palette"[^>]*data-mode="(light|dark)"/)?.[1] as PaletteLayer["theme_mode"] | undefined;
  const bg = html.match(/--nx-bg:\s*(#[0-9A-Fa-f]{6})/)?.[1];
  const dark = mode ?? (bg ? (parseInt(bg.slice(1, 3), 16) + parseInt(bg.slice(3, 5), 16) + parseInt(bg.slice(5, 7), 16) < 180 ? "dark" : "light") : undefined);
  return { primary_color: primary, theme_mode: dark };
}
