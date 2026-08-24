/**
 * NEXORA — BUSCA: pesquisa real em código, comandos e versões do projeto.
 */
import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Block, EmptyState, LoadingState, Panel, useRpcAction } from "../shared";
import { searchProjectKnowledge } from "@/lib/project-ecosystem.functions";

export default function SearchPanel({ projectId }: { projectId: string }) {
  const run = useRpcAction<{ projectId: string; query: string }, any>(searchProjectKnowledge);
  const [q, setQ] = useState("");

  return (
    <Panel title="Busca" description="Encontra onde algo está no projeto: arquivo, comando de origem e versão. Sem resultados inventados.">
      <div className="space-y-3">
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim().length >= 2) run.mutate({ projectId, query: q.trim() });
          }}
        >
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder='ex.: "botão de WhatsApp" ou "formulário de contato"'
            className="h-9 max-w-md text-xs"
          />
          <Button size="sm" type="submit" disabled={q.trim().length < 2 || run.isPending} className="gap-1">
            <Search className="h-3.5 w-3.5" /> Buscar
          </Button>
        </form>

        {run.isPending && <LoadingState label="Pesquisando no estado real do projeto…" />}
        {run.data && (
          <div className="space-y-3">
            <Block title={`Código (${run.data.files.length})`}>
              {run.data.files.length ? (
                <ul className="space-y-1.5 text-xs">
                  {run.data.files.map((f: any) => (
                    <li key={f.id} className="rounded border border-border/50 p-2">
                      <div className="font-medium">{f.path} <span className="text-muted-foreground">· linha {f.line} · build v{f.buildVersion}</span></div>
                      <pre className="mt-1 overflow-x-auto whitespace-pre-wrap text-[11px] text-muted-foreground">{f.excerpt}</pre>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>Nenhum arquivo contém esse termo.</EmptyState>
              )}
            </Block>

            <Block title={`Comandos (${run.data.commands.length})`}>
              {run.data.commands.length ? (
                <ul className="space-y-1.5 text-xs">
                  {run.data.commands.map((c: any) => (
                    <li key={c.id} className="rounded border border-border/50 p-2">
                      <div className="line-clamp-2">{c.content}</div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {c.status} · {new Date(c.createdAt).toLocaleString()} {c.versionNumber ? `· gerou v${c.versionNumber}` : ""}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>Nenhum comando registrado com esse termo.</EmptyState>
              )}
            </Block>

            <Block title={`Versões (${run.data.versions.length})`}>
              {run.data.versions.length ? (
                <ul className="space-y-1.5 text-xs">
                  {run.data.versions.map((v: any) => (
                    <li key={v.id} className="rounded border border-border/50 p-2">
                      <div className="font-medium">v{v.versionNumber}</div>
                      <div className="line-clamp-2 text-muted-foreground">{v.prompt}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>Nenhuma versão com esse termo.</EmptyState>
              )}
            </Block>
          </div>
        )}
      </div>
    </Panel>
  );
}
