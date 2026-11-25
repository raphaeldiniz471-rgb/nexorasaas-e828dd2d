/**
 * Job Manager + Document Composer + Auto-Correction + Version Engine.
 * Cada chamada de `runJobStep` executa UMA etapa curta e persiste o checkpoint,
 * então falhas retomam da última etapa válida, sem recomeçar tudo.
 */
import type { Chapter, DocumentModel, DocSpec, JobState } from "./model";
import { chapterFingerprint } from "./model";
import { understand } from "./brain";
import { EngineError, buildMindMap, createExercises, findChapterImage, lessonToMaterial, planDocument, researchTopic, writeChapter } from "./engines.server";
import { auditDocument, type Audit } from "./quality";
import { buildPdf, planPages, readJpeg, renderDocumentPages, type EmbeddedImage } from "./render.server";
import { editorialPlanningStep, editorialChapterStep } from "./editorial.server";
import type { EditorialCheckpoint } from "./editorial";
import { mapWithConcurrency } from "../async-pool";
import { DocumentAiError } from "./gemini.server";
import { ZodError } from "zod";

type Db = { from: (t: string) => any };

export type Checkpoint = {
  material?: string;
  repairs?: Record<string, number>;
  exerciseRepairs?: number;
  creditOp?: string | null;
  pagePlan?: number;
  audit?: Audit;
  pending?: string[]; // capítulos a (re)gerar
  lesson?: { title: string; items: { kind: string; title: string; text: string }[] } | null;
  renderFixes?: number;
  started?: boolean;
  editorial?: EditorialCheckpoint;
};

export type CreateOptions = { lesson?: Checkpoint["lesson"]; sourceLesson?: DocSpec["sourceLesson"]; kind?: DocSpec["kind"]; topic?: string; included?: boolean };

const PROGRESS: Record<JobState, number> = { QUEUED: 0, RESEARCHING: 8, PLANNING: 15, CREATING: 20, VISUALIZING: 75, LAYOUT: 82, RENDERING: 88, AUDITING: 94, CORRECTING: 90, COMPLETED: 100, FAILED: 0 };
const MAX_REPAIRS = 2;

/** Short, secret-free reason for the process log. */
function editorialFailure(error: unknown): string {
  if (error instanceof DocumentAiError) return error.code === "quota" ? "limite de uso" : error.code === "access" ? "acesso recusado" : error.code === "output" ? "resposta incompleta" : "serviço indisponível";
  if (error instanceof ZodError) return "formato inválido";
  return error instanceof Error ? error.message.slice(0, 120) : "falha desconhecida";
}

async function log(db: Db, job: { id: string; user_id: string }, state: string, message: string, level = "info") {
  await db.from("nexora_document_job_events").insert({ job_id: job.id, user_id: job.user_id, state, message, level });
}

function emptyModel(spec: DocSpec): DocumentModel {
  return {
    metadata: { title: spec.title, subtitle: "", objective: "", audience: spec.audience, level: spec.level, createdAt: new Date().toISOString() },
    spec, chapters: [], mindMap: null, exercises: [], references: [], conclusion: "",
  };
}

export async function createDocument(db: Db, userId: string, request: string, creditOp: string | null, opts: CreateOptions = {}) {
  const spec = understand(request);
  if (opts.kind) spec.kind = opts.kind;
  if (opts.topic) { spec.topic = opts.topic; spec.title = opts.topic.charAt(0).toUpperCase() + opts.topic.slice(1); }
  if (opts.sourceLesson) spec.sourceLesson = opts.sourceLesson;
  // Idempotência: o mesmo pedido repetido em poucos minutos reaproveita o documento em andamento.
  const since = new Date(Date.now() - 3 * 60_000).toISOString();
  const { data: dup } = await db.from("nexora_documents").select("id").eq("user_id", userId).eq("request", request).neq("status", "FAILED").gte("created_at", since).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (dup) {
    const { data: j } = await db.from("nexora_document_jobs").select("id").eq("document_id", dup.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (j) return { documentId: dup.id as string, jobId: j.id as string };
  }
  // Créditos: reserva antes de gerar; confirma ao concluir e estorna em falha.
  if (!creditOp && !opts.included) {
    const { reserveCredits, buildIdempotencyKey } = await import("@/lib/credit-engine/engine.server");
    const r = await reserveCredits({ userId, operation: "document.generate", idempotencyKey: buildIdempotencyKey(["doc", userId, request, Math.floor(Date.now() / 180_000)]), metadata: { kind: spec.kind, topic: spec.topic } });
    if (!r.ok) throw new Error("Você não tem créditos suficientes para criar este material agora.");
    creditOp = r.operationId;
  }
  const { data: doc, error } = await db.from("nexora_documents").insert({
    user_id: userId, request, title: spec.title, kind: spec.kind, audience: spec.audience, level: spec.level, spec, status: "QUEUED", current_version: 1,
  }).select("id").single();
  if (error) throw new Error(error.message);
  await db.from("nexora_document_versions").insert({ document_id: doc.id, user_id: userId, version: 1, model: emptyModel(spec), change_note: "Versão inicial" });
  const { data: job } = await db.from("nexora_document_jobs").insert({ document_id: doc.id, user_id: userId, version: 1, state: "RESEARCHING", progress: 2, checkpoint: { creditOp, lesson: opts.lesson ?? null } satisfies Checkpoint }).select("id").single();
  await log(db, { id: job.id, user_id: userId }, "document_generation_started", `Analisando solicitação: ${spec.kind}, ${spec.subject ?? "geral"}, nível ${spec.level}${spec.targetPages ? `, ~${spec.targetPages} páginas` : ""}${spec.sourceLesson ? `, a partir da aula "${spec.sourceLesson.title}"` : ""}.`);
  return { documentId: doc.id as string, jobId: job.id as string };
}

/** Version Engine: nova versão a partir de uma edição inteligente (regeneração parcial). */
export async function editDocument(db: Db, userId: string, documentId: string, instruction: string) {
  const { data: doc } = await db.from("nexora_documents").select("*").eq("id", documentId).single();
  const { data: ver } = await db.from("nexora_document_versions").select("model").eq("document_id", documentId).eq("version", doc.current_version).single();
  const model = structuredClone(ver.model) as DocumentModel;
  const lower = instruction.toLowerCase();
  const num = lower.match(/cap[ií]tulo\s+(\d+)|aula\s+(\d+)/);
  let target: Chapter | undefined = num ? model.chapters[Number(num[1] ?? num[2]) - 1] : undefined;
  if (!target) {
    const words = lower.split(/\W+/).filter((w) => w.length > 3);
    target = [...model.chapters].sort((a, b) => words.filter((w) => b.title.toLowerCase().includes(w)).length - words.filter((w) => a.title.toLowerCase().includes(w)).length)[0];
    const title = target?.title.toLowerCase();
    if (title && !words.some((w) => title.includes(w))) target = undefined;
  }
  const pending: string[] = [];
  let startState: JobState = "CREATING";
  if (/\bcapa\b|layout|diagrama[çc][aã]o|profissional|visual/.test(lower) && !/cap[ií]tulo/.test(lower)) {
    startState = "RENDERING"; // refaz capa/diagramação sem reescrever conteúdo
  } else if (/exerc[ií]cio|quest[õo]es|perguntas/.test(lower)) {
    model.exercises = [];
    startState = "VISUALIZING";
  } else if (/imagem|imagens|foto|ilustra/.test(lower)) {
    model.spec.wantsImages = true;
    for (const c of target ? [target] : model.chapters) c.images = [];
    startState = "VISUALIZING";
  } else if (/mapa mental/.test(lower)) {
    const remove = /(?:sem|remov[ae]|retir[ae]|exclu[ai])\b.*mapa mental|mapa mental\b.*(?:remov[ae]|retir[ae]|exclu[ai])/i.test(lower);
    model.spec.wantsMindMap = !remove;
    model.mindMap = null;
    startState = "VISUALIZING";
  } else {
    const targets = target ? [target] : model.chapters;
    for (const c of targets) { c.status = "planned"; (c as Chapter & { editNote?: string }).editNote = instruction; pending.push(c.id); }
  }
  const version = doc.current_version + 1;
  await db.from("nexora_document_versions").insert({ document_id: documentId, user_id: userId, version, model, change_note: instruction.slice(0, 300) });
  await db.from("nexora_documents").update({ current_version: version, status: startState, updated_at: new Date().toISOString() }).eq("id", documentId);
  const { data: prior } = await db.from("nexora_document_jobs").select("checkpoint").eq("document_id", documentId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  const previous = (prior?.checkpoint ?? {}) as Checkpoint;
  const { data: job } = await db.from("nexora_document_jobs").insert({ document_id: documentId, user_id: userId, version, state: startState, progress: PROGRESS[startState], checkpoint: { pending, ...(previous.material ? { material: previous.material } : {}), ...(previous.lesson ? { lesson: previous.lesson } : {}) } satisfies Checkpoint }).select("id").single();
  await log(db, { id: job.id, user_id: userId }, "document_version_created", `Versão ${version} criada: ${instruction.slice(0, 160)}`);
  return { jobId: job.id as string, version, target: target?.title ?? null };
}

async function loadImages(model: DocumentModel): Promise<Map<string, EmbeddedImage>> {
  const map = new Map<string, EmbeddedImage>();
  const urls = model.chapters.flatMap((c) => c.images.map((i) => i.url)).slice(0, 10);
  await mapWithConcurrency(urls, 3, async (url, i) => {
    try {
      const r = await fetch(url, { headers: { "user-agent": "NexoraDocuments/1.0" }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) return;
      const bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes.length > 600_000) return;
      const img = readJpeg(bytes, `Im${i + 1}`);
      if (img) map.set(url, img);
    } catch { /* imagem indisponível: página segue só com texto */ }
  });
  return map;
}

export async function runJobStep(db: Db, jobId: string) {
  const { data: job } = await db.from("nexora_document_jobs").select("*").eq("id", jobId).single();
  if (!job) throw new Error("Processo não encontrado.");
  if (job.state === "COMPLETED" || job.state === "FAILED") return job;
  const now = Date.now();
  if (job.locked_until && new Date(job.locked_until).getTime() > now) return job; // outra etapa em execução
  const { data: claimed, error: claimError } = await db.from("nexora_document_jobs")
    .update({ locked_until: new Date(now + 120_000).toISOString() }).eq("id", jobId).eq("state", job.state)
    .or(`locked_until.is.null,locked_until.lte.${new Date(now).toISOString()}`).select("id").maybeSingle();
  if (claimError) throw new Error("Não foi possível reservar a próxima etapa do documento.");
  if (!claimed) return job;

  const { data: doc } = await db.from("nexora_documents").select("*").eq("id", job.document_id).single();
  const { data: ver } = await db.from("nexora_document_versions").select("*").eq("document_id", job.document_id).eq("version", job.version).single();
  const model = ver.model as DocumentModel;
  const spec = (model.spec ?? doc.spec) as DocSpec;
  const cp = (job.checkpoint ?? {}) as Checkpoint;
  let state = job.state as JobState;
  let progress = job.progress as number;
  let pdf: { base64: string; pageCount: number } | null = null;

  const saveModel = async () => {
    for (const c of model.chapters) c.fingerprint = chapterFingerprint(c);
    await db.from("nexora_document_versions").update({ model, fingerprints: Object.fromEntries(model.chapters.map((c) => [c.id, c.fingerprint])) }).eq("id", ver.id);
  };

  try {
    switch (state) {
      case "QUEUED":
      case "RESEARCHING": {
        let r: Awaited<ReturnType<typeof researchTopic>>;
        try { r = await researchTopic(spec); } catch (e) { if (!cp.lesson) throw e; r = { references: [], material: JSON.stringify({ sections: [] }), images: [] }; }
        model.references = r.references;
        cp.material = r.material.slice(0, 400000);
        if (cp.lesson) {
          cp.material = lessonToMaterial(cp.material, cp.lesson);
          model.references.unshift({ id: "aula", title: `Aula: ${cp.lesson.title}`, url: "", source: "Aulas Nexora" });
        }
        await log(db, job, "RESEARCHING", `Pesquisa concluída: ${r.references.length} fonte(s) registrada(s).`);
        if (r.images[0]) (cp as Checkpoint & { coverImage?: unknown }).coverImage = r.images[0];
        state = "PLANNING";
        break;
      }
      case "PLANNING": {
        cp.editorial ??= {};
        if (!cp.editorial.disabled) {
          try {
            const ready = await editorialPlanningStep(spec, model, cp.editorial, doc.request, cp.material ?? "");
            await log(db, job, "PLANNING", ready ? "Gemini revisou o tipo, os critérios de qualidade e a organização do documento." : "Gemini definiu o documento, seus critérios e a sequência de conteúdo.");
            if (!ready) break;
          } catch (error) {
            cp.editorial.disabled = true;
            await log(db, job, "PLANNING", `Gemini indisponível ou resposta inválida (${editorialFailure(error)}). Planejamento nativo com as fontes encontradas; sem trocar para outro serviço pago.`, "warn");
          }
        }
        if (cp.editorial.disabled) {
          const plan = await planDocument(spec, doc.user_id, cp.material ?? "");
          model.metadata = plan.metadata;
          model.chapters = plan.chapters;
        }
        cp.pending = model.chapters.map((c) => c.id);
        await db.from("nexora_documents").update({ title: model.metadata.title }).eq("id", doc.id);
        await log(db, job, "PLANNING", `Estrutura criada: ${model.chapters.length} capítulos.`);
        state = "CREATING";
        break;
      }
      case "CREATING":
      case "CORRECTING": {
        const pending = (cp.pending ?? model.chapters.filter((c) => c.status === "planned").map((c) => c.id)).filter((id) => model.chapters.some((c) => c.id === id));
        if (!pending.length) { state = state === "CORRECTING" ? "RENDERING" : "VISUALIZING"; break; }
        cp.editorial ??= {};
        if (!cp.editorial.disabled) {
          const id = pending[0];
          const chapter = model.chapters.find((item) => item.id === id);
          if (!chapter) throw new Error("Capítulo não encontrado.");
          try {
            const editNote = (chapter as Chapter & { editNote?: string }).editNote;
            const written = await editorialChapterStep(model, chapter, cp.editorial, cp.material ?? "", doc.request, editNote);
            await log(db, job, state, written ? `Capítulo "${chapter.title}" redigido e revisado pelo Gemini; citações conferidas no material.` : `Gemini: ${cp.editorial.chapter?.phase === "revise" ? "corrigindo" : "revisando"} "${chapter.title}".`);
            if (written) {
              delete (written as Chapter & { editNote?: string }).editNote;
              const idx = model.chapters.findIndex((item) => item.id === written.id);
              model.chapters[idx] = written;
              cp.pending = pending.filter((item) => item !== written.id);
              progress = 20 + Math.round(model.chapters.filter((item) => item.status !== "planned").length / model.chapters.length * 50);
            }
            break;
          } catch (error) {
            const transient = error instanceof DocumentAiError && (error.code === "output" || error.code === "unavailable");
            if (transient && (cp.editorial.failures ?? 0) < 2) {
              cp.editorial.failures = (cp.editorial.failures ?? 0) + 1;
              await log(db, job, state, `Gemini: ${editorialFailure(error)} em "${chapter.title}"; repetindo esta etapa (${cp.editorial.failures}/2).`, "warn");
              break;
            }
            cp.editorial.disabled = true;
            delete cp.editorial.chapter;
            if (model.editorial) model.editorial.provider = "mixed";
            // Native writer extracts one source per chapter: drop pending chapters that would repeat a source already used.
            const used = new Set(model.chapters.filter((c) => !pending.includes(c.id)).map((c) => c.outline[0]));
            const keep = new Set<string>();
            for (const c of model.chapters) {
              if (!pending.includes(c.id)) continue;
              const key = c.outline[0] ?? "";
              if (!used.has(key)) { used.add(key); keep.add(c.id); }
            }
            model.chapters = model.chapters.filter((c) => !pending.includes(c.id) || keep.has(c.id));
            cp.pending = pending.filter((id) => keep.has(id));
            await log(db, job, state, `Gemini indisponível ou conteúdo não validado (${editorialFailure(error)}). Continuação extrativa nativa; a revisão automática não é garantia de veracidade.`, "warn");
            break;
          }
        }
        // Content Engine em paralelo: até 3 capítulos por etapa, cada um validado isoladamente.
        const batch = pending.slice(0, 3);
        const results = await Promise.allSettled(batch.map(async (id) => {
          const idx = model.chapters.findIndex((c) => c.id === id);
          const ch = model.chapters[idx] as Chapter & { editNote?: string };
          const tries = cp.repairs?.[id] ?? 0;
          const fix = ch.editNote ?? (state === "CORRECTING" || tries > 0 ? "O capítulo anterior ficou curto ou incompleto. Escreva todas as seções com profundidade (mínimo 450 caracteres por seção)." : undefined);
          const written = await writeChapter(spec, model, ch, doc.user_id, cp.material ?? "", fix);
          written.generation = { provider: "native", reviewed: false };
          delete (written as Chapter & { editNote?: string }).editNote;
          written.images = ch.images;
          return { idx, written };
        }));
        const ok = results.filter((r): r is PromiseFulfilledResult<{ idx: number; written: Chapter }> => r.status === "fulfilled").map((r) => r.value);
        if (!ok.length) throw (results[0] as PromiseRejectedResult).reason;
        for (const { idx, written } of ok) model.chapters[idx] = written;
        const doneIds = new Set(ok.map((o) => model.chapters[o.idx].id));
        cp.pending = [...pending.filter((id) => !doneIds.has(id))];
        const total = model.chapters.length;
        const done = model.chapters.filter((c) => c.status !== "planned").length;
        progress = 20 + Math.round((done / total) * 50);
        await log(db, job, state, `Capítulos escritos: ${ok.map((o) => `${o.idx + 1}. ${o.written.title}`).join("; ")}.`);
        break;
      }
      case "VISUALIZING": {
        if (spec.wantsImages) {
          await log(db, job, "document_image_search_started", "Pesquisando recursos visuais com fonte e licença...");
          const needs = model.chapters.filter((c) => !c.images.length).slice(0, 12);
          const exclude = new Set(model.chapters.flatMap((c) => c.images.map((x) => x.url)));
          const found = await mapWithConcurrency(needs, 3, (c) => findChapterImage(spec, c, exclude));
          const assets: Record<string, unknown>[] = [];
          needs.forEach((c, i) => {
            const img = found[i];
            if (img && !model.chapters.some((o) => o.images.some((x) => x.url === img.url))) {
              c.images = [img];
              assets.push({ document_id: doc.id, user_id: doc.user_id, kind: "image", source: img.source || "wikimedia", url: img.url, title: img.title, description: img.caption ?? img.description, license: [img.license, img.author ? `Autor: ${img.author}` : "", img.accessedAt ? `Acesso: ${img.accessedAt}` : ""].filter(Boolean).join(" | "), used_in: [{ chapter: c.id, version: job.version, role: img.role, origin: img.origin }], version: job.version });
            }
          });
          if (assets.length) await db.from("nexora_document_assets").insert(assets);
          await log(db, job, "document_image_selected", `${assets.length} imagem(ns) selecionada(s) por relevância; ${needs.length - assets.length} capítulo(s) sem imagem adequada (layout adaptado).`);
        }
        model.mindMap = spec.wantsMindMap ? buildMindMap(model) : null;
        if (spec.wantsExercises && model.exercises.length < 6) model.exercises = await createExercises(spec, model, doc.user_id);
        if (!model.conclusion) model.conclusion = model.chapters.map((c) => c.summary).filter(Boolean).slice(-2).join(" ");
        await log(db, job, "VISUALIZING", `Recursos: ${model.chapters.filter((c) => c.images.length).length} imagem(ns), ${model.chapters.reduce((n, c) => n + c.visuals.length, 0)} visual(is), ${model.exercises.length} exercício(s), mapa mental ${model.mindMap ? "criado" : "não solicitado"}.`);
        state = "LAYOUT";
        break;
      }
      case "LAYOUT": {
        cp.pagePlan = planPages(model).length;
        await log(db, job, "document_layout_generated", `Plano de páginas: ${cp.pagePlan} blocos de página antes da paginação automática.`);
        state = "RENDERING";
        break;
      }
      case "RENDERING": {
        const imgs = await loadImages(model);
        // Imagem que não carregou não fica quebrada: sai do modelo e o layout se adapta.
        for (const c of model.chapters) c.images = c.images.filter((i) => imgs.has(i.url));
        const { pages, outline } = renderDocumentPages(model, imgs);
        const built = buildPdf(pages, { title: model.metadata.title }, [...imgs.values()], outline);
        pdf = built;
        cp.audit = auditDocument(model, built);
        await db.from("nexora_document_versions").update({ pdf_base64: built.base64, page_count: built.pageCount, audit: cp.audit }).eq("id", ver.id);
        await log(db, job, "RENDERING", `PDF renderizado: ${built.pageCount} páginas.`);
        state = "AUDITING";
        break;
      }
      case "AUDITING": {
        await log(db, job, "document_validation_started", "Validando conteúdo, layout, imagens e tipografia...");
        const audit = cp.audit ?? auditDocument(model);
        const renderFix = audit.issues.filter((i) => i.module === "render" && i.code !== "sparse_pages");
        if (renderFix.length && (cp.renderFixes ?? 0) < MAX_REPAIRS) {
          cp.renderFixes = (cp.renderFixes ?? 0) + 1;
          // Correção: remove imagens sem crédito/repetidas e re-diagrama.
          const seenUrl = new Set<string>();
          for (const c of model.chapters) c.images = c.images.filter((im) => { const ok = !!im.license && !seenUrl.has(im.url); seenUrl.add(im.url); return ok; });
          await log(db, job, "document_auto_corrected", `Correção de layout: ${renderFix.map((i) => i.message).join(" ")}`, "warn");
          state = "RENDERING";
          break;
        }
        const fixable = audit.issues.filter((i) => i.module === "content" && i.target && (cp.repairs?.[i.target] ?? 0) < MAX_REPAIRS);
        const exFix = audit.issues.some((i) => i.module === "exercise") && (cp.exerciseRepairs ?? 0) < MAX_REPAIRS;
        if (audit.ok) {
          state = "COMPLETED";
          await log(db, job, "document_generation_completed", `Documento validado (nota ${audit.score}${audit.metrics.sparsePages ? `, ${audit.metrics.sparsePages} página(s) com pouco conteúdo` : ""}). PDF pronto.`);
        } else if (fixable.length || exFix) {
          cp.repairs = cp.repairs ?? {};
          const ids = [...new Set(fixable.flatMap((i) => i.target ? [i.target] : []))];
          const repairs = cp.repairs;
          ids.forEach((id) => { repairs[id] = (repairs[id] ?? 0) + 1; });
          cp.pending = ids;
          if (exFix) { cp.exerciseRepairs = (cp.exerciseRepairs ?? 0) + 1; model.exercises = await createExercises(spec, model, doc.user_id); }
          await log(db, job, "document_validation_failed", `Correção automática: ${audit.issues.map((i) => i.message).join(" ")}`, "warn");
          state = "CORRECTING";
        } else {
          throw new EngineError("AUDITING", `Não foi possível atingir a qualidade mínima: ${audit.issues.map((i) => i.message).join(" ")}`);
        }
        break;
      }
    }
    await saveModel();
    progress = state === "CREATING" || state === "CORRECTING" ? progress : Math.max(progress, PROGRESS[state]);
    await db.from("nexora_document_jobs").update({ state, progress, checkpoint: cp, attempts: 0, error: null, locked_until: null, updated_at: new Date().toISOString() }).eq("id", jobId);
    await db.from("nexora_documents").update({ status: state, updated_at: new Date().toISOString() }).eq("id", doc.id);
    if (state === "COMPLETED") {
      await log(db, job, "COMPLETED", `Documento v${job.version} pronto.`);
      if (cp.creditOp) { const { confirmCredits } = await import("@/lib/credit-engine/engine.server"); await confirmCredits(cp.creditOp); }
    }
    return { ...job, state, progress, pageCount: pdf?.pageCount };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const attempts = (job.attempts ?? 0) + 1;
    const failed = attempts >= 3 || (e instanceof EngineError && e.stage === "AUDITING");
    const friendly = /429|quota/i.test(msg) ? "O serviço atingiu seu limite de uso. Tente novamente mais tarde." : /401|403/i.test(msg) ? "O serviço recusou o acesso. Verifique a conexão configurada." : msg.slice(0, 300);
    await log(db, job, state, failed ? `Falhou: ${friendly}` : `Etapa falhou, tentando de novo (${attempts}/3): ${friendly}`, "error");
    await db.from("nexora_document_jobs").update({ state: failed ? "FAILED" : state, attempts, error: friendly, checkpoint: cp, locked_until: null, updated_at: new Date().toISOString() }).eq("id", jobId);
    if (failed) {
      await db.from("nexora_documents").update({ status: "FAILED" }).eq("id", doc.id);
      if (cp.creditOp) { const { releaseCredits } = await import("@/lib/credit-engine/engine.server"); await releaseCredits(cp.creditOp, "document_failed"); }
    }
    return { ...job, state: failed ? "FAILED" : state, error: friendly, attempts };
  }
}
