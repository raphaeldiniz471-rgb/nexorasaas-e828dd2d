/**
 * NEXORA — ARQUIVOS: árvore real persistida + rastreabilidade da alteração.
 */
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, FileCode2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AsyncArea, Block, LoadingState, Metric, Panel, useRpcAction, useRpcQuery } from "../shared";
import { getProjectFile, getProjectFileTree } from "@/lib/project-ecosystem.functions";

type FileMeta = {
  id: string;
  path: string;
  language: string;
  bytes: number;
  lines: number;
  status: "new" | "changed" | "removed" | "unchanged";
  added: number;
  removed: number;
  updatedAt: string;
  origin: { changeSetId: string; commandId: string | null; agent: string | null; skillId: string | null; versionNumber: number | null } | null;
};

type TreeData = {
  build: { build_version: number; status: string; file_count: number; total_bytes: number; generator_version: string } | null;
  previousBuild: { build_version: number } | null;
  files: FileMeta[];
  removedFiles?: { path: string }[];
};

const STATUS_UI: Record<string, string> = {
  new: "border-emerald-500/30 text-emerald-400",
  changed: "border-amber-500/30 text-amber-400",
  removed: "border-rose-500/30 text-rose-400",
  unchanged: "border-border/60 text-muted-foreground",
};

export default function FilesPanel({ projectId }: { projectId: string }) {
  const q = useRpcQuery<TreeData>(["console", projectId, "files"], getProjectFileTree, { projectId });
  const open = useRpcAction<{ projectId: string; fileId: string }, { path: string; content: string; language: string }>(getProjectFile);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<FileMeta | null>(null);

  const files = q.data?.files ?? [];
  const visible = useMemo(
    () => files.filter((f) => f.path.toLowerCase().includes(filter.trim().toLowerCase())),
    [files, filter],
  );

  return (
    <Panel title="Arquivos" description="Estrutura real do projeto persistida no backend, com estado e origem de cada alteração.">
      <AsyncArea query={q} isEmpty={(d) => !d.files.length} emptyLabel="Nenhum arquivo gerado ainda. Gere o código na aba Código.">
        {(d) => (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-4">
              <Metric label="Arquivos" value={d.files.length} />
              <Metric label="Build" value={d.build ? `v${d.build.build_version}` : "—"} hint={d.build?.status} />
              <Metric label="Tamanho" value={`${Math.round((d.build?.total_bytes ?? 0) / 1024)} KB`} />
              <Metric label="Gerador" value={d.build?.generator_version ?? "—"} />
            </div>

            <Block
              title="Árvore"
              right={
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder="Filtrar caminho"
                    className="h-8 w-44 pl-7 text-xs"
                  />
                </div>
              }
            >
              <ul className="max-h-72 space-y-1 overflow-auto text-xs">
                {visible.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left transition ${
                        selected?.id === f.id ? "bg-primary/10" : "hover:bg-foreground/5"
                      }`}
                      onClick={() => {
                        setSelected(f);
                        open.mutate({ projectId, fileId: f.id });
                      }}
                    >
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">{f.path}</span>
                      <Badge variant="outline" className={`shrink-0 text-[10px] ${STATUS_UI[f.status]}`}>{f.status}</Badge>
                      <span className="shrink-0 tabular-nums text-muted-foreground">{f.lines}L</span>
                    </button>
                  </li>
                ))}
                {(d.removedFiles ?? []).map((f) => (
                  <li key={f.path} className="flex items-center gap-2 px-2 py-1.5 text-muted-foreground line-through">
                    <FileCode2 className="h-3.5 w-3.5" /> {f.path}
                    <Badge variant="outline" className={`text-[10px] ${STATUS_UI.removed}`}>removido</Badge>
                  </li>
                ))}
              </ul>
            </Block>

            {selected && (
              <Block
                title={selected.path}
                right={
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1"
                    disabled={!open.data}
                    onClick={() => {
                      if (open.data) void navigator.clipboard.writeText(open.data.content).then(() => toast.success("Copiado"));
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" /> Copiar
                  </Button>
                }
              >
                <div className="grid gap-1 text-[11px] text-muted-foreground sm:grid-cols-2">
                  <div>tipo: {selected.language}</div>
                  <div>tamanho: {selected.bytes} bytes · {selected.lines} linhas</div>
                  <div>estado: {selected.status} (+{selected.added}/-{selected.removed})</div>
                  <div>atualizado: {new Date(selected.updatedAt).toLocaleString()}</div>
                  <div>versão: {selected.origin?.versionNumber ? `v${selected.origin.versionNumber}` : "—"}</div>
                  <div>agente: {selected.origin?.agent ?? "codegen"}</div>
                  <div className="sm:col-span-2">
                    comando de origem: {selected.origin?.commandId ? selected.origin.commandId.slice(0, 8) : "geração completa"}
                  </div>
                </div>
                {open.isPending && <LoadingState label="Carregando arquivo real…" />}
                {open.data && (
                  <pre className="max-h-80 overflow-auto rounded-md border border-border/50 bg-muted/10 p-2 text-[11px] leading-relaxed">
                    {open.data.content.split("\n").map((line, i) => (
                      <div key={i} className="flex gap-3">
                        <span className="w-8 shrink-0 select-none text-right text-muted-foreground/50">{i + 1}</span>
                        <span className="whitespace-pre">{line}</span>
                      </div>
                    ))}
                  </pre>
                )}
              </Block>
            )}
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}
