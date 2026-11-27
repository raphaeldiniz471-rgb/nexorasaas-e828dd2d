import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Copy, Download, GitCompare, History, Loader2, RotateCcw, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  compareNexoraDocumentVersions, duplicateNexoraDocument, restoreNexoraDocumentVersion,
  editNexoraDocument, getNexoraDocument, getNexoraDocumentPdf, retryNexoraDocumentJob, runNexoraDocumentStep,
} from "@/lib/documents/documents.functions";
import type { DocumentModel } from "@/lib/documents/model";

export const Route = createFileRoute("/_authenticated/documentos/$id")({
  head: () => ({
    meta: [
      { title: "Workspace do documento — Nexora" },
      { name: "description", content: "Acompanhe, edite e baixe o documento criado pela Nexora." },
      { property: "og:title", content: "Workspace do documento — Nexora" },
      { property: "og:description", content: "Estrutura, páginas, versões e PDF final." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DocumentWorkspace,
});

const LABEL: Record<string, string> = {
  QUEUED: "Na fila", RESEARCHING: "Pesquisando fontes", PLANNING: "Planejando a estrutura", CREATING: "Escrevendo capítulos", VISUALIZING: "Criando imagens, mapa e exercícios",
  LAYOUT: "Planejando páginas", RENDERING: "Diagramando e gerando o PDF", AUDITING: "Revisando qualidade", CORRECTING: "Corrigindo automaticamente", COMPLETED: "Pronto", FAILED: "Falhou",
};
const TERMINAL = new Set(["COMPLETED", "FAILED"]);

function DocumentWorkspace() {
  const { id } = Route.useParams();
  const get = useServerFn(getNexoraDocument);
  const step = useServerFn(runNexoraDocumentStep);
  const retry = useServerFn(retryNexoraDocumentJob);
  const edit = useServerFn(editNexoraDocument);
  const pdf = useServerFn(getNexoraDocumentPdf);
  const restore = useServerFn(restoreNexoraDocumentVersion);
  const duplicate = useServerFn(duplicateNexoraDocument);
  const compare = useServerFn(compareNexoraDocumentVersions);
  const navigate = useNavigate();
  const [diff, setDiff] = useState<Awaited<ReturnType<typeof compare>> | null>(null);
  const q = useQuery({ queryKey: ["nexora-document", id], queryFn: () => get({ data: { id } }) });
  const running = useRef(false);
  const [instruction, setInstruction] = useState("");
  const [tab, setTab] = useState<"estrutura" | "exercicios" | "referencias" | "versoes" | "processo">("estrutura");

  const job = q.data?.job;
  // Tempo real: qualquer mudança do documento/etapas atualiza a tela sem polling.
  useEffect(() => {
    const ch = supabase.channel(`doc-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "nexora_documents", filter: `id=eq.${id}` }, () => q.refetch())
      .on("postgres_changes", { event: "*", schema: "public", table: "nexora_document_jobs", filter: `document_id=eq.${id}` }, () => q.refetch())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!job || TERMINAL.has(job.state) || running.current) return;
    running.current = true;
    (async () => {
      try {
        let state = job.state;
        while (!TERMINAL.has(state)) {
          const r = await step({ data: { jobId: job.id } });
          state = r.state;
          await q.refetch();
          if (r.error && !TERMINAL.has(state)) await new Promise((res) => setTimeout(res, 4000));
        }
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        running.current = false;
        q.refetch();
      }
    })();
  }, [job?.id, job?.state]); // eslint-disable-line react-hooks/exhaustive-deps

  async function download(version: number) {
    const r = await pdf({ data: { id, version } });
    if (!r.base64) return toast.error("PDF ainda não disponível nesta versão.");
    const bin = atob(r.base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(q.data?.doc.title ?? "documento").replace(/[^\w\- ]+/g, "")}-v${version}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  async function applyEdit() {
    if (instruction.trim().length < 3) return;
    try {
      const r = await edit({ data: { documentId: id, instruction } });
      toast.success(r.target ? `Editando: ${r.target} (v${r.version})` : `Nova versão v${r.version} em criação`);
      setInstruction("");
      q.refetch();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  if (q.isLoading) return <div className="p-8 text-sm text-muted-foreground">Carregando…</div>;
  if (!q.data) return <div className="p-8 text-sm">Documento não encontrado.</div>;
  const { doc, versions, events, assets } = q.data;
  const model = q.data.model as DocumentModel | null;
  const audit = q.data.audit as { score?: number; issues?: { message: string }[] } | null;
  const busy = job && !TERMINAL.has(job.state);

  return (
    <div className="nx-suite mx-auto w-full max-w-5xl space-y-6 p-4 md:p-8">
      <Link to="/documentos" className="inline-flex items-center gap-1 text-sm text-muted-foreground"><ArrowLeft className="h-4 w-4" /> Documentos</Link>
      <header className="nx-suite-heading space-y-2">
        <h1 className="text-2xl font-semibold">{model?.metadata.title || doc.title}</h1>
        <p className="text-sm text-muted-foreground">{model?.metadata.subtitle || doc.request}</p>
      </header>

      <section className="nx-suite-band space-y-4 p-5">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="flex min-w-0 items-center gap-2 font-medium">{busy && <Loader2 className="h-4 w-4 shrink-0 animate-spin" />}<span className="truncate">{busy && events.length ? events[events.length - 1].message : LABEL[job?.state ?? doc.status] ?? doc.status}</span></span>
          <span className="text-muted-foreground">v{doc.current_version}{q.data.pageCount ? ` · ${q.data.pageCount} páginas` : ""}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${job?.progress ?? 0}%` }} /></div>
        {job?.error && <p className="text-sm text-destructive">{job.error}</p>}
        <div className="flex flex-wrap gap-2">
          {doc.status === "COMPLETED" && <Button onClick={() => download(doc.current_version)}><Download className="mr-2 h-4 w-4" /> Baixar PDF</Button>}
          {doc.status === "COMPLETED" && (
            <Button variant="outline" onClick={async () => { try { const r = await duplicate({ data: { documentId: id } }); toast.success("Cópia criada."); navigate({ to: "/documentos/$id", params: { id: r.documentId } }); } catch (e) { toast.error((e as Error).message); } }}>
              <Copy className="mr-2 h-4 w-4" /> Duplicar
            </Button>
          )}
          {job?.state === "FAILED" && (
            <Button variant="outline" onClick={async () => { await retry({ data: { jobId: job.id } }); q.refetch(); }}>
              <RotateCcw className="mr-2 h-4 w-4" /> Continuar de onde parou
            </Button>
          )}
        </div>
      </section>

      {doc.status === "COMPLETED" && (
        <section className="nx-suite-band space-y-3 p-5">
          <p className="text-sm font-medium">Edição inteligente</p>
          <Textarea rows={2} value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder='Ex.: "Adicione imagens relevantes", "Refaça a capa", "Adicione cinco exercícios", "Mais exemplos no capítulo 3".' />
          <Button variant="secondary" onClick={applyEdit}><Wand2 className="mr-2 h-4 w-4" /> Aplicar (só a parte afetada é refeita)</Button>
        </section>
      )}

      <nav aria-label="Áreas do documento" className="nx-suite-toolbar flex gap-1 overflow-x-auto text-sm">
        {(["estrutura", "exercicios", "referencias", "versoes", "processo"] as const).map((t) => (
          <Button key={t} variant="ghost" size="sm" aria-pressed={tab === t} onClick={() => setTab(t)} className="nx-suite-tab capitalize">
            {t === "exercicios" ? "Exercícios" : t === "referencias" ? "Referências" : t === "versoes" ? "Versões" : t}
          </Button>
        ))}
      </nav>

      {tab === "estrutura" && (
        <ol className="space-y-3">
          {model?.chapters.length ? model.chapters.map((c, i) => (
            <li key={c.id} className="nx-suite-card border p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium">{i + 1}. {c.title}</p>
                <span className="shrink-0 text-xs text-muted-foreground">{c.status === "planned" ? "planejado" : "escrito"}</span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{c.objective}</p>
              <ul className="mt-2 list-disc pl-5 text-sm">{(c.sections.length ? c.sections.map((s) => s.heading) : c.outline).map((s) => <li key={s}>{s}</li>)}</ul>
              {!!c.visuals.length && <p className="mt-2 text-xs text-muted-foreground">Recursos: {c.visuals.map((v) => v.kind === "timeline" ? "linha do tempo" : v.kind === "table" ? "tabela" : v.kind === "flow" ? "fluxograma" : "destaque").join(", ")}</p>}
              {c.images[0] && (
                <figure className="mt-3">
                  <img src={c.images[0].url} alt={c.images[0].caption ?? c.images[0].title} className="max-h-40 rounded-lg object-cover" loading="lazy" />
                  <figcaption className="mt-1 text-xs text-muted-foreground">{c.images[0].caption ?? c.images[0].title} · {c.images[0].license ?? "fonte na página de origem"}</figcaption>
                </figure>
              )}
            </li>
          )) : <p className="text-sm text-muted-foreground">A estrutura aparece aqui assim que o planejamento terminar.</p>}
          {audit?.issues?.length ? <li className="rounded-xl border p-4 text-sm"><p className="font-medium">Auditoria (nota {audit.score})</p>{audit.issues.map((x) => <p key={x.message} className="text-muted-foreground">• {x.message}</p>)}</li> : null}
        </ol>
      )}
      {tab === "exercicios" && (
        <ol className="space-y-2 text-sm">{model?.exercises.map((e, i) => <li key={e.id} className="rounded-lg border p-3"><p>{i + 1}. {e.prompt}</p><p className="mt-1 text-muted-foreground">Resposta: {e.answer}</p></li>)}</ol>
      )}
      {tab === "referencias" && (
        <ul className="space-y-2 text-sm">
          {model?.references.map((r) => <li key={r.id}><a href={r.url} target="_blank" rel="noreferrer" className="underline">{r.title}</a> <span className="text-muted-foreground">— {r.source}</span></li>)}
          {assets.map((a) => <li key={a.url ?? a.title} className="text-muted-foreground">Imagem: {a.title} — {a.license}</li>)}
        </ul>
      )}
      {tab === "versoes" && (
        <ul className="space-y-2 text-sm">{versions.map((v) => (
          <li key={v.version} className="nx-suite-card flex flex-wrap items-center justify-between gap-3 border p-4">
            <span>v{v.version} — {v.change_note}{v.page_count ? ` (${v.page_count} págs.)` : ""}</span>
            <span className="flex shrink-0 gap-1">
              {v.page_count ? <Button size="sm" variant="ghost" aria-label={`Baixar v${v.version}`} onClick={() => download(v.version)}><Download className="h-4 w-4" /></Button> : null}
              {v.version !== doc.current_version && (
                <>
                  <Button size="sm" variant="ghost" aria-label={`Comparar v${v.version}`} onClick={async () => setDiff(await compare({ data: { documentId: id, a: v.version, b: doc.current_version } }))}><GitCompare className="h-4 w-4" /></Button>
                  {v.page_count ? <Button size="sm" variant="ghost" aria-label={`Restaurar v${v.version}`} onClick={async () => { try { const r = await restore({ data: { documentId: id, version: v.version } }); toast.success(`v${v.version} restaurada como v${r.version}.`); q.refetch(); } catch (e) { toast.error((e as Error).message); } }}><History className="h-4 w-4" /></Button> : null}
                </>
              )}
            </span>
          </li>
        ))}
        {diff && (
          <li className="rounded-lg border bg-card p-3">
            <p className="font-medium">v{diff.a.version} → v{diff.b.version}</p>
            <p className="text-muted-foreground">Páginas {diff.a.pages ?? "-"} → {diff.b.pages ?? "-"} · Imagens {diff.a.images} → {diff.b.images} · Exercícios {diff.a.exercises} → {diff.b.exercises} · Nota {diff.a.score ?? "-"} → {diff.b.score ?? "-"}</p>
            {!!diff.added.length && <p>Novos capítulos: {diff.added.join(", ")}</p>}
            {!!diff.removed.length && <p>Removidos: {diff.removed.join(", ")}</p>}
            {!!diff.changed.length && <p>Alterados: {diff.changed.join(", ")}</p>}
            {!diff.added.length && !diff.removed.length && !diff.changed.length && <p className="text-muted-foreground">Mesmo conteúdo nos capítulos.</p>}
          </li>
        )}
        </ul>
      )}
      {tab === "processo" && (
        <ul className="space-y-1 text-sm">{events.map((e, i) => <li key={i} className={e.level === "error" ? "text-destructive" : e.level === "warn" ? "font-medium" : ""}>{new Date(e.created_at).toLocaleTimeString("pt-BR")} · {e.message}</li>)}</ul>
      )}
    </div>
  );
}
