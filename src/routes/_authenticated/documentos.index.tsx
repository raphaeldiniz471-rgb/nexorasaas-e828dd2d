import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { FileText, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { createNexoraDocument, listNexoraDocuments } from "@/lib/documents/documents.functions";

export const Route = createFileRoute("/_authenticated/documentos/")({
  head: () => ({
    meta: [
      { title: "Documentos — Nexora" },
      { name: "description", content: "Crie apostilas, guias e livros digitais completos em PDF com a inteligência da Nexora." },
      { property: "og:title", content: "Documentos — Nexora" },
      { property: "og:description", content: "Apostilas e PDFs completos criados pela Nexora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DocumentsPage,
});

const STATUS: Record<string, string> = {
  QUEUED: "Na fila", RESEARCHING: "Pesquisando", PLANNING: "Planejando", CREATING: "Escrevendo", VISUALIZING: "Ilustrando",
  LAYOUT: "Diagramando", RENDERING: "Gerando PDF", AUDITING: "Revisando", CORRECTING: "Corrigindo", COMPLETED: "Pronto", FAILED: "Falhou",
};

function DocumentsPage() {
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const list = useServerFn(listNexoraDocuments);
  const create = useServerFn(createNexoraDocument);
  const docs = useQuery({ queryKey: ["nexora-documents"], queryFn: () => list() });

  async function submit() {
    if (request.trim().length < 8) return toast.error("Descreva o material que você quer criar.");
    setBusy(true);
    try {
      const r = await create({ data: { request } });
      navigate({ to: "/documentos/$id", params: { id: r.documentId } });
    } catch (e) {
      toast.error((e as Error).message || "Não foi possível iniciar o documento.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="nx-suite mx-auto w-full max-w-5xl space-y-8 p-4 md:p-8">
      <header className="nx-suite-heading space-y-3">
        <h1 className="flex items-center gap-2 text-2xl font-semibold"><FileText className="h-6 w-6 text-primary" /> Documentos</h1>
        <p className="text-sm text-muted-foreground">Apostilas, guias e livros digitais.</p>
      </header>
      <section className="nx-suite-band space-y-4 p-5 sm:p-6">
        <h2 className="font-semibold">Novo documento</h2>
        <Textarea aria-label="Pedido do documento" value={request} onChange={(e) => setRequest(e.target.value)} rows={4} placeholder="Ex.: Crie uma apostila completa sobre História do Brasil para o ensino médio." />
        <Button variant="premium" onClick={submit} disabled={busy} className="w-full sm:w-auto">
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />} Criar documento
        </Button>
      </section>
      <section className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Seus documentos</h2>
        {docs.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
        {docs.data?.length === 0 && <div className="nx-suite-empty"><FileText className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="text-sm text-muted-foreground">Nenhum documento ainda.</p></div>}
        <ul className="grid gap-3 sm:grid-cols-2">
          {docs.data?.map((d) => (
            <li key={d.id}>
              <Link to="/documentos/$id" params={{ id: d.id }} className="nx-suite-card flex h-full items-center justify-between gap-3 border p-5">
                <div className="min-w-0">
                  <p className="truncate font-medium">{d.title}</p>
                  <p className="text-xs text-muted-foreground">{d.kind} · {d.audience} · v{d.current_version}</p>
                </div>
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs">{STATUS[d.status] ?? d.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
