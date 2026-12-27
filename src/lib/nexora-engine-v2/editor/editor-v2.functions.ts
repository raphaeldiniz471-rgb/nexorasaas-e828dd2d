import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

/** Carrega projeto+versão atual do dono (lança se não for dele). */
async function load(projectId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: project } = await supabaseAdmin.from("ai_builder_projects").select("id,name,current_version_id").eq("id", projectId).eq("user_id", userId).maybeSingle();
  if (!project?.current_version_id) throw new Error("Projeto não encontrado ou ainda sem versão.");
  const { data: version } = await supabaseAdmin.from("ai_builder_versions").select("html").eq("id", project.current_version_id).eq("project_id", project.id).maybeSingle();
  return { sb: supabaseAdmin, project, html: String(version?.html ?? "") };
}

async function saveVersion(sb: Awaited<ReturnType<typeof load>>["sb"], userId: string, projectId: string, html: string, prompt: string) {
  const { data: id, error } = await sb.rpc("ai_builder_create_version" as never, { _user_id: userId, _project_id: projectId, _html: html, _prompt: prompt.slice(0, 500) } as never);
  if (error) throw new Error(error.message);
  const { data: pub } = await sb.from("published_sites").select("slug").eq("project_id", projectId).eq("user_id", userId).maybeSingle();
  return { versionId: id as string | null, publishedSlug: pub?.slug ?? null };
}

/** Edição pelo chat de apps/lojas criados pelo Motor V2. */
export const editAppV2ByChat = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), prompt: z.string().trim().min(2).max(2000), assetUrls: z.array(z.string().url().max(2000)).max(12).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { editV2, isV2App, enablePaymentInHtml, readData } = await import("./index");
    const { stripPaymentKeysV2, PAY_LABEL } = await import("../payments");
    const adv = await import("./advisor");
    const { sb, project, html } = await load(data.projectId, context.userId);
    const composedApp = html.includes('id="nx-app-composition"');
    if (!isV2App(html) && !composedApp) throw new Error("Este projeto não é um aplicativo do novo motor.");
    const cur = readData(html);
    const { classifyEditIntent } = await import("./route");
    const intent = classifyEditIntent(data.prompt, data.assetUrls?.length ?? 0);
    // Pergunta sobre o projeto → resposta pelos dados reais, sem mudar nada.
    if (cur && intent === "question" && adv.isQuestion(data.prompt)) {
      const tips = adv.suggest(cur);
      const summary = adv.answer(cur, data.prompt) + (tips.length ? `\n\nSugestão: ${tips.join("; ")}.` : "");
      const safeQ = stripPaymentKeysV2(data.prompt);
      await sb.from("ai_builder_messages").insert([
        { project_id: project.id, user_id: context.userId, role: "user", content: safeQ },
        { project_id: project.id, user_id: context.userId, role: "assistant", content: summary },
      ] as never);
      return { status: "answered" as const, summary, changes: [] as string[], missing: [] as string[], card: null, renamedTo: null, html: null, versionId: null, publishedSlug: null, publishRequired: false };
    }
    // Desenho livre dos aplicativos: campo do cartão muda a árvore salva; novo visual é uma nova composição cobrada, com estorno se for recusada.
    const design = composedApp && intent === "design" ? (await import("../universal/app-edit")).editAppDesign(html, data.prompt) : null;
    if (design) {
      let next: string | null = null, creditOp: string | null = null; const changes: string[] = [], missing: string[] = [];
      if (design.kind === "local") { next = design.html; changes.push(...design.changes); missing.push(...design.missing); }
      else {
        const { OPERATION } = await import("@/lib/credit-engine/policy");
        const { reserveCredits, releaseCredits, buildIdempotencyKey } = await import("@/lib/credit-engine/engine.server");
        const reservation = await reserveCredits({ userId: context.userId, operation: OPERATION.VISUAL_SIMPLE, idempotencyKey: buildIdempotencyKey(["app-redraw", data.projectId, project.current_version_id, data.prompt]), projectId: data.projectId, metadata: { surface: "app-redraw" } });
        if (!reservation.ok) missing.push(reservation.message);
        else if (reservation.duplicate) missing.push("este mesmo desenho já está em processamento; aguarde a conclusão antes de tentar novamente");
        else {
          const { stripAppSynthesis } = await import("../universal/app-bridge");
          const composed = await (await import("../universal/app-compose.server")).composeApp(stripAppSynthesis(html), `Aplicativo ${project.name}. Pedido de aparência do dono: ${stripPaymentKeysV2(data.prompt)}`).catch(() => ({ applied: false as const, reason: "unavailable" }));
          if (composed.applied) { creditOp = reservation.operationId; next = composed.html; changes.push("Cartões, topo, menu e gavetas redesenhados; funções e dados continuam os mesmos."); }
          else { await releaseCredits(reservation.operationId, "APP_COMPOSITION_" + composed.reason); missing.push("o novo desenho não passou na conferência; nada foi alterado e os créditos voltaram"); }
        }
      }
      const safePrompt = stripPaymentKeysV2(data.prompt);
      let saved: { versionId: string | null; publishedSlug: string | null } = { versionId: null, publishedSlug: null };
      try { if (next) saved = await saveVersion(sb, context.userId, project.id, next, safePrompt); }
      catch (e) { if (creditOp) await (await import("@/lib/credit-engine/engine.server")).releaseCredits(creditOp, "app_redraw_save_failed"); throw e; }
      if (creditOp) await (await import("@/lib/credit-engine/engine.server")).confirmCredits(creditOp);
      const summary = [...changes, ...missing.map((m) => `Atenção: ${m}.`)].join(" ");
      await sb.from("ai_builder_messages").insert([
        { project_id: project.id, user_id: context.userId, role: "user", content: safePrompt },
        { project_id: project.id, user_id: context.userId, role: "assistant", content: summary },
      ] as never);
      return { status: next ? "applied" as const : "not_applied" as const, summary, changes, missing, card: null, renamedTo: null, html: next, ...saved, publishRequired: !!next && !!saved.publishedSlug };
    }
    const r = editV2(html, data.prompt, data.assetUrls ?? []);
    let out = r.html;
    let changes = [...r.changes];
    const missing = [...r.missing];
    // Evolução do SaaS: banco primeiro (só aditivo, tabelas do próprio app); se falhar, nada muda na tela.
    if (r.schema?.statements.length && out !== html) {
      const { applySchemaEvolution } = await import("../orchestrator.server");
      const m = await applySchemaEvolution(String(project.id), r.schema);
      if (!m.ok) { out = html; changes = []; missing.push("não consegui atualizar o banco deste sistema, então nada foi alterado — tente de novo em instantes"); console.error("[saas-evolution]", m.error); }
    }
    if (r.paymentKey) {
      const ps = await import("../payments.server");
      const v = await ps.verifyPaymentKeyV2(r.paymentKey.provider, r.paymentKey.secret);
      const ix = changes.findIndex((c) => c.startsWith("Chave do ")); if (ix >= 0) changes.splice(ix, 1);
      if (!v.ok) missing.push(`não ativei o ${PAY_LABEL[r.paymentKey.provider]}: ${v.error}`);
      else {
        await ps.savePaymentConfigV2(String(project.id), context.userId, r.paymentKey.provider, r.paymentKey.secret, v.label, r.paymentKey.provider === "mercadopago" ? (await import("../payments")).extractMpPublicKeyV2(data.prompt) : null);
        const en = enablePaymentInHtml(out);
        if (en) { out = en; changes.push(`Pagamento online pelo ${PAY_LABEL[r.paymentKey.provider]} ativado${v.label ? ` (conta ${v.label})` : ""}.`); }
        else missing.push("a chave foi salva, mas esta loja foi criada sem banco de pedidos; gere a loja de novo para ativar o pagamento");
      }
    }
    if (!r.paymentKey) {
      const pk = (await import("../payments")).extractMpPublicKeyV2(data.prompt);
      if (pk && (await (await import("../payments.server")).savePublicKeyV2(String(project.id), pk))) {
        const en = enablePaymentInHtml(out); if (en) out = en;
        changes.push("Public Key do Mercado Pago salva: seus clientes já podem pagar com cartão e Pix sem sair do app.");
        const mi = missing.findIndex((m) => m.startsWith("não entendi")); if (mi >= 0) missing.splice(mi, 1);
      }
    }
    const safePrompt = stripPaymentKeysV2(data.prompt);
    const changed = out !== html;
    const saved = changed ? await saveVersion(sb, context.userId, project.id, out, safePrompt) : { versionId: null, publishedSlug: null };
    const renamedTo = changed ? r.renamedTo : null;
    if (renamedTo) await sb.from("ai_builder_projects").update({ name: renamedTo } as never).eq("id", project.id).eq("user_id", context.userId);
    const nextD = readData(out);
    // Dicas de loja (banner/slogan) não valem para SaaS compilado.
    const tips = out !== html && nextD && !(await import("../saas/compiled-editor")).isCompiledApp(out) ? adv.suggest(nextD) : [];
    const summary = [...changes, ...missing.map((m) => `Atenção: ${m}.`)].join(" ") + (tips.length ? ` Próximo passo sugerido: ${tips.join("; ")}.` : "");
    await sb.from("ai_builder_messages").insert([
      { project_id: project.id, user_id: context.userId, role: "user", content: safePrompt },
      { project_id: project.id, user_id: context.userId, role: "assistant", content: summary },
    ] as never);
    return { status: changed ? "applied" : r.card ? "card" : "not_applied", summary, changes, missing, card: r.card, renamedTo, html: changed ? out : null, ...saved, publishRequired: changed && !!saved.publishedSlug };
  });

/** Envio do card de integração: valida a chave no provedor, cifra e ativa. */
export const submitIntegrationCardV2 = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), secret: z.string().trim().min(10).max(500) }).parse(d))
  .handler(async ({ data, context }) => {
    const { extractPaymentKeyV2, PAY_LABEL } = await import("../payments");
    const { enablePaymentInHtml } = await import("./index");
    const key = extractPaymentKeyV2(data.secret);
    if (!key) return { ok: false as const, error: "Formato de chave não reconhecido. Confira se copiou a chave completa." };
    const ps = await import("../payments.server");
    const v = await ps.verifyPaymentKeyV2(key.provider, key.secret);
    if (!v.ok) return { ok: false as const, error: `O ${PAY_LABEL[key.provider]} recusou: ${v.error}.` };
    const { sb, project, html } = await load(data.projectId, context.userId);
    const { extractMpPublicKeyV2 } = await import("../payments");
    await ps.savePaymentConfigV2(String(project.id), context.userId, key.provider, key.secret, v.label, key.provider === "mercadopago" ? extractMpPublicKeyV2(data.secret) : null);
    const en = enablePaymentInHtml(html);
    if (!en) return { ok: false as const, error: "Chave salva, mas esta loja foi criada sem banco de pedidos; gere a loja de novo para ativar o pagamento." };
    const saved = await saveVersion(sb, context.userId, project.id, en, `Integração ${PAY_LABEL[key.provider]}`);
    const msg = `Pagamento online pelo ${PAY_LABEL[key.provider]} ativado${v.label ? ` (conta ${v.label})` : ""}.`;
    await sb.from("ai_builder_messages").insert({ project_id: project.id, user_id: context.userId, role: "assistant", content: msg } as never);
    return { ok: true as const, message: msg, ...saved };
  });
